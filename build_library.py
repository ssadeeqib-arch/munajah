import json,re,shutil,os,collections
S='/home/claude/src_data'; W='/home/claude/dua/www'
def L(p): return json.load(open(f'{S}/{p}'))
DIA=re.compile(r'[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200c-\u200f]')
def norm(s):
    s=DIA.sub('',s)
    for a,b in (('أ','ا'),('إ','ا'),('آ','ا'),('ٱ','ا'),('ى','ي'),('ة','ه'),('ؤ','و'),('ئ','ي')): s=s.replace(a,b)
    return ' '.join(re.sub(r'[^\u0621-\u064a ]',' ',s).split())
def grams(t,k=3): return {tuple(t[i:i+k]) for i in range(len(t)-k+1)}
books={k:L(f'hadith/{k}.json') for k in ['bukhari','muslim','riyad','abudawud','tirmidhi','nasai','ibnmajah']}
NAME={'bukhari':'Sahih al-Bukhari','muslim':'Sahih Muslim','riyad':'Riyad al-Salihin','abudawud':'Sunan Abi Dawud','tirmidhi':"Jami' al-Tirmidhi",'nasai':"Sunan al-Nasa'i",'ibnmajah':'Sunan Ibn Majah'}
chap={k:{c['id']:c for c in v['chapters']} for k,v in books.items()}
H=[];idx=collections.defaultdict(set)
for k,v in books.items():
    for x in v['hadiths']:
        t=norm(x['arabic']); i=len(H); H.append((k,x,' '+t+' '))
        for g in grams(t.split()): idx[g].add(i)
ORDER=list(NAME)
def refs_for(matn):
    t=norm(matn).split()
    if len(t)<3: return []
    g=grams(t); c=collections.Counter(i for x in g for i in idx.get(x,()))
    need=max(1,int(len(g)*(.7 if len(g)>3 else 1)+.999))
    best={}
    for i,n in c.items():
        if n>=need:
            k=H[i][0]
            if k not in best or n>best[k][0]: best[k]=(n,i)
    return [ref(best[k][1],best[k][0]/len(g)) for k in ORDER if k in best]
def ref(i,score=1):
    k,x,_=H[i]; c=chap[k].get(x['chapterId'],{})
    return {'b':NAME[k],'c':c.get('english','').strip(),'full':score>=.95,'ar':x['arabic'].strip(),'en':((x['english'].get('narrator','')+' '+x['english'].get('text','')).strip())}
refstore=[];refmap={}
def rid(r):
    key=(r['b'],r['ar'])
    if key not in refmap: refmap[key]=len(refstore); refstore.append({k:r[k] for k in ('b','c','ar','en')})
    return [refmap[key],1 if r['full'] else 0]

GROUPS=[('Morning & Evening',[1,129,130,131]),('Sleep & Waking',[2,3,29,30,31]),('Purification & Mosque',[4,5,6,7,10,11,12,13]),('Prayer',list(range(18,29))+[32,33,42]),('Home, Dress & Food',[8,9,14,15,16,17]+list(range(68,77))),
 ('Hardship & Protection',list(range(34,47))+[82,83,88,92,94,110,111,124,125,126,128]),('Family & Social Life',[47,48,77,78,79,80,81,84,85,86,87,89,90,91,93,108,109,112,113,114,132]),('Sickness & Funeral',list(range(49,61))),('Nature & Weather',list(range(61,68))),('Travel',list(range(95,107))),('Hajj & Umrah',list(range(115,122))),('Praise, Joy & Salawat',[107,122,123,127])]
g_of={c:g for g,l in GROUPS for c in l}
ad=L('adhkar/adhkar.json'); en={i['audio']:i for c in L('en/en.json') for i in c['array']}
duas=[];known=[]
for c in ad:
    eng=next(x for x in L('en/en.json') if x['filename']==c['filename'])
    for it in c['array']:
        e=en.get(it['audio']) or {'text':''}
        ar=it['text'].strip()
        q=re.findall(r'\(\((.*?)\)\)',ar,re.S)
        matn=max(q,key=len) if q else ar
        quran='﴿' in ar
        rs=[] if quran else refs_for(matn)
        au=it['audio'].split('/')[-1]
        if os.path.exists(f'{S}/adhkar/audio/{au}'): shutil.copy(f'{S}/adhkar/audio/{au}',f'{W}/../audio/{au}')
        else: au=None
        duas.append({'id':f"h{c['id']}-{it['id']}",'g':g_of.get(c['id'],'Other'),'cat':eng['category'].strip(),'catAr':c['category'].strip(),'ar':ar,'en':e['text'].strip(),'tr':(e.get('transliteration') or '').strip(),'n':it.get('count',1),'audio':au,'src':'Hisn al-Muslim','quran':quran,'refs':[rid(r) for r in rs]})
        known.append(grams(norm(matn).split()))
hisn=len(duas)
OPEN=('اللهم','ربنا','رب اغفر','رب اعوذ','رب اني','اعوذ','سبحان الله','سبحانك','لا اله الا الله','الحمد لله','استغفر الله','بسمك','باسمك','بسم الله','يا مقلب','لبيك','اسال الله','يا حي')
RULES=[('Sleep & Waking',r'نمت|مضجع|فراش|احيا واموت|sleep|bed'),('Morning & Evening',r'اصبح|امسي|morning|evening'),('Travel',r'سفر|journey|travel'),('Nature & Weather',r'مطر|استسق|اسقنا|rain|wind'),('Sickness & Funeral',r'مريض|اشف|الباس|جنازه|funeral|sick|grave'),('Hardship & Protection',r'اعوذ|الكرب|الهم|refuge|distress'),('Prayer',r'صلاه|صلاته|ركوع|سجود|تشهد|prayer|prostrat'),('Home, Dress & Food',r'طعام|اكل|ثوب|food|meal'),('Praise, Joy & Salawat',r'^(سبحان|الحمد|لا اله)')]
seen=[];added={}
for i,(k,x,_) in enumerate(H):
    if k not in ('bukhari','muslim','riyad'): continue
    if k=='riyad' and x['chapterId'] not in (13,14,15,16): continue
    for seg in re.findall(r'["“]([^"“”]{8,900})["”]',x['arabic']):
        seg=' '.join(re.sub(r'[\u200c-\u200f]','',seg).split()).strip(' .،؛:-'); t=norm(seg)
        core=re.sub(r'^(قل |قولي |قولوا )','',t); tk=core.split()
        if not core.startswith(OPEN) or not 4<=len(tk)<=110: continue
        if re.search(r'عليك ب|العن|دوسا|هل بلغت|اللهم انج|احببه|احرم ما بين|يا ام |اكفنيهم|انقذه|ارحمهما',core): continue
        if core.startswith('سبحان الله') and len(tk)>2 and not tk[2].startswith(('و','عدد','العظيم','لا')): continue
        if core.startswith(('لا اله الا الله ومن','اللهم هل بلغت','بسم الله الرحمن الرحيم من محمد')): continue
        g=grams(tk)
        def over(o): return o and len(g&o)/min(len(g),len(o))>=.75
        h=next((j for j,o in enumerate(known) if over(o)),None)
        if h is not None:
            r=rid(ref(i)); 
            if r[0] not in [a for a,_ in duas[h]['refs']] and len(duas[h]['refs'])<7 and NAME[k] not in [refstore[a]['b'] for a,_ in duas[h]['refs']]: duas[h]['refs'].append(r)
            continue
        h=next((j for j,o in enumerate(seen) if over(o)),None)
        if h is not None:
            d=added[h]
            if NAME[k] not in [refstore[a]['b'] for a,_ in d['refs']]: d['refs'].append(rid(ref(i)))
            continue
        en_=x['english']; full=(en_.get('narrator','')+' '+en_.get('text','')).strip()
        hay=core+' '+full.lower()
        grp=next((n for n,p in RULES if re.search(p,core if n=='Praise, Joy & Salawat' else hay)),'General Supplications')
        note=re.findall(r'\(\(\s*((?:رَ?وَ?اه|متفق|مُ?تَّ?فَ)[^()]*)\)\)',x['arabic']) if k=='riyad' else []
        d={'id':f"s{len(seen)}-{k}{x['idInBook']}",'g':grp,'cat':chap[k][x['chapterId']]['english'].strip(),'catAr':chap[k][x['chapterId']]['arabic'],'ar':seg,'en':full,'tr':'','n':1,'audio':None,'src':NAME[k],'quran':False,'refs':[rid(ref(i))],'note':'; '.join(note)}
        added[len(seen)]=d; seen.append(g); duas.append(d)
# 99 names, as listed in Tirmidhi's narration
x=next(x for x in books['tirmidhi']['hadiths'] if 'المهيمن' in norm(x['arabic']) and 'الصبور' in norm(x['arabic']))
a=DIA.sub('',x['arabic']); raw=x['arabic'].split()
ws=[norm(t) for t in raw]
start=next(i for i,t in enumerate(ws) if t=='الرحمن'); end=next(i for i,t in enumerate(ws) if t=='الصبور')+1
w=raw[start:end]; ar=[];i=0
while i<len(w):
    p=norm(w[i])
    k=2 if p=='مالك' else 3 if p=='ذو' else 1
    ar.append(' '.join(w[i:i+k])); i+=k
e=x['english']['text']; e=e[e.index('(Allāhu Lā Ilāha Illā Huwa),')+len('(Allāhu Lā Ilāha Illā Huwa),'):]
pairs=[]
for m in re.finditer(r'\s*(.+?)\s*\(((?:Ar|As|Al|At|Ad|Adh|Ash|Az|Aṣ|Aḍ|Aẓ|An|Aṭ|Māli|Dhu)[^()]*)\)\s*[,.]',e):
    mean=re.sub(r'\s*\([^()]*\)','',m[1]).strip(); pairs.append((mean[0].upper()+mean[1:],m[2]))
assert len(ar)==98 and len(pairs)==98
ar.insert(0,'اللَّهُ'); pairs.insert(0,('The one God, the only One worthy of worship','Allāh'))
names=[{'ar':a_,'tr':t,'en':m} for a_,(m,t) in zip(ar,pairs)]
json.dump({'duas':duas,'refs':refstore,'names':names,'groups':[g for g,_ in GROUPS]+['General Supplications']},open(f'{W}/data/lib.json','w'),ensure_ascii=False,separators=(',',':'))
H_=duas[:hisn]
print('hisn',hisn,'withref',sum(bool(d['refs']) for d in H_),'quran',sum(d['quran'] for d in H_),'unverified',sum(not d['refs'] and not d['quran'] for d in H_),'sunnah',len(duas)-hisn)
print(collections.Counter(d['g'] for d in duas)); print(names[:3],names[-2:])
import random; random.seed(1)
for d in random.sample(duas[hisn:],14): print(d['src'],d['g'],'|',d['ar'][:150])
