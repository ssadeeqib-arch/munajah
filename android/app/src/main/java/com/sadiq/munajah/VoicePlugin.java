package com.sadiq.munajah;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.view.WindowManager;
import android.speech.tts.UtteranceProgressListener;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Locale;

@CapacitorPlugin(name = "Voice", permissions = { @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO }) })
public class VoicePlugin extends Plugin {
    private SpeechRecognizer rec;
    private TextToSpeech tts;
    private boolean ttsReady;
    private PluginCall speaking;
    private volatile boolean stopDownload;
    private volatile boolean downloading;
    private static final String AUDIO = "https://raw.githubusercontent.com/ssadeeqib-arch/munajah/main/audio/";

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), s -> ttsReady = s == TextToSpeech.SUCCESS);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            public void onStart(String id) {}
            public void onDone(String id) { spoken(id); }
            public void onError(String id) { spoken(id); }
            @Override public void onStop(String id, boolean interrupted) { spoken(id); }
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        if (!ttsReady || tts.setLanguage(new Locale("ar")) < TextToSpeech.LANG_AVAILABLE) {
            call.reject("Install an Arabic voice: phone Settings, Text-to-speech.");
            return;
        }
        tts.setSpeechRate(0.85f);
        if (speaking != null) speaking.resolve();
        speaking = call;
        tts.speak(call.getString("text", ""), TextToSpeech.QUEUE_FLUSH, null, call.getCallbackId());
    }

    private synchronized void spoken(String id) {
        if (speaking != null && speaking.getCallbackId().equals(id)) { speaking.resolve(); speaking = null; }
    }

    private File audioDir() {
        File d = new File(getContext().getFilesDir(), "audio");
        d.mkdirs();
        return d;
    }

    private ArrayList<String> missing(PluginCall call) throws Exception {
        ArrayList<String> out = new ArrayList<>();
        for (Object o : call.getArray("files").toList()) {
            String f = String.valueOf(o);
            if (f.matches("[0-9]+\\.mp3") && !new File(audioDir(), f).exists()) out.add(f);
        }
        return out;
    }

    @PluginMethod
    public void audioStatus(PluginCall call) {
        try {
            call.resolve(new JSObject().put("dir", audioDir().getAbsolutePath())
                .put("missing", missing(call).size()).put("busy", downloading));
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    // One file at a time; finished files are kept, so a dropped connection only loses the current one.
    @PluginMethod
    public void download(PluginCall call) {
        if (downloading) { call.reject("Already downloading."); return; }
        downloading = true;
        stopDownload = false;
        keepAwake(true);
        new Thread(() -> {
            try {
                ArrayList<String> list = missing(call);
                int done = 0;
                for (String f : list) {
                    for (int attempt = 1; ; attempt++) {
                        if (stopDownload) throw new IOException("Stopped.");
                        try { fetch(f); break; }
                        catch (IOException e) {
                            if (attempt == 5) throw new IOException("Connection lost. Tap Download to carry on.");
                            Thread.sleep(3000L * attempt);
                        }
                    }
                    notifyListeners("progress", new JSObject().put("done", ++done).put("total", list.size()));
                }
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage());
            } finally {
                downloading = false;
                keepAwake(false);
            }
        }).start();
    }

    private void fetch(String name) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(AUDIO + name).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(30000);
        c.setRequestProperty("Accept-Encoding", "identity");
        File part = new File(audioDir(), name + ".part");
        try {
            if (c.getResponseCode() != 200) throw new IOException("Server " + c.getResponseCode());
            long got = 0, want = c.getContentLength();
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                byte[] b = new byte[16384];
                for (int n; (n = in.read(b)) > 0; got += n) out.write(b, 0, n);
            }
            if (want > 0 && got != want) throw new IOException("Incomplete file");
            if (!part.renameTo(new File(audioDir(), name))) throw new IOException("Could not save");
        } finally {
            c.disconnect();
        }
    }

    private void keepAwake(boolean on) {
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    @PluginMethod
    public void stopDownloading(PluginCall call) {
        stopDownload = true;
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        getActivity().startActivity(new Intent(Intent.ACTION_VIEW,
            Uri.parse("https://github.com/ssadeeqib-arch/munajah/releases/latest/download/munajah.apk")));
        call.resolve();
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        if (tts != null) tts.stop();
        call.resolve();
    }

    @PluginMethod
    public void listen(PluginCall call) {
        if (getPermissionState("mic") != PermissionState.GRANTED) requestPermissionForAlias("mic", call, "micResult");
        else start(call);
    }

    @PermissionCallback
    private void micResult(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) start(call);
        else call.reject("Allow the microphone to search by recitation.");
    }

    private void start(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                call.reject("This phone has no speech recognition service.");
                return;
            }
            if (rec != null) rec.destroy();
            rec = SpeechRecognizer.createSpeechRecognizer(getContext());
            rec.setRecognitionListener(new RecognitionListener() {
                public void onResults(Bundle b) {
                    ArrayList<String> m = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    call.resolve(new JSObject().put("matches", new JSArray(m == null ? new ArrayList<String>() : m)));
                }
                public void onError(int e) {
                    if (e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)
                        call.reject("I could not hear that. Try again.");
                    else voiceWindow(call, e);
                }
                public void onReadyForSpeech(Bundle b) {}
                public void onBeginningOfSpeech() {}
                public void onRmsChanged(float v) {}
                public void onBufferReceived(byte[] b) {}
                public void onEndOfSpeech() {}
                public void onPartialResults(Bundle b) {}
                public void onEvent(int t, Bundle b) {}
            });
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-SA");
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
            i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
            rec.startListening(i);
        });
    }

    private void voiceWindow(PluginCall call, int reason) {
        getActivity().runOnUiThread(() -> {
            if (rec != null) { rec.destroy(); rec = null; }
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-SA");
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
            i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Recite your du\u2019a");
            call.getData().put("reason", reason);
            try { startActivityForResult(call, i, "windowResult"); }
            catch (Exception e) { call.reject("No voice recognition found (code " + reason + "). Install or enable the Google app."); }
        });
    }

    @ActivityCallback
    private void windowResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        ArrayList<String> m = data == null ? null : data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (m == null || m.isEmpty())
            call.reject("Nothing was recognised (code " + call.getData().optInt("reason") + "). Try again with data on.");
        else call.resolve(new JSObject().put("matches", new JSArray(m)));
    }

    @Override
    protected void handleOnDestroy() {
        if (rec != null) rec.destroy();
        if (tts != null) tts.shutdown();
    }
}
