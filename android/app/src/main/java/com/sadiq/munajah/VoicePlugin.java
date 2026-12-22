package com.sadiq.munajah;

import android.Manifest;
import android.content.Intent;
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

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), s -> ttsReady = s == TextToSpeech.SUCCESS);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        if (!ttsReady || tts.setLanguage(new Locale("ar")) < TextToSpeech.LANG_AVAILABLE) {
            call.reject("Install an Arabic voice: phone Settings, Text-to-speech.");
            return;
        }
        tts.setSpeechRate(0.85f);
        tts.speak(call.getString("text", ""), TextToSpeech.QUEUE_FLUSH, null, "dua");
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
                    boolean quiet = e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
                    call.reject(quiet ? "I could not hear that. Try again."
                        : "Recognition failed (" + e + "). Offline, the Arabic speech pack must be installed.");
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

    @Override
    protected void handleOnDestroy() {
        if (rec != null) rec.destroy();
        if (tts != null) tts.shutdown();
    }
}
