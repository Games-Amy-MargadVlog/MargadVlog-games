"""Дуу бичих өрөөнөөс гарсан zip-ийг тоглоомд оруулна.
Ажиллуулах: python3 -I tools/voice.py <margad-voice-xx.zip> [зөвхөн,эдгээр,id]
Zip дотор mn_<id>.wav эсвэл en_<id>.wav байна. Ярианы чангыг тэгшилж margad/voice/<хэл>/<id>.mp3 болгоод list.js-д бүртгэнэ. ffmpeg хэрэгтэй."""
import array, io, pathlib, re, subprocess, sys, wave, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'margad' / 'voice'
LIST = ROOT / 'list.js'

def main(src, only):
    z, names, added = zipfile.ZipFile(src), LIST.read_text('utf8'), []
    for n in z.namelist():
        m = re.fullmatch(r'(mn|en)_([a-z0-9_]+)\.wav', n)
        if not m or (only and m[2] not in only) or z.getinfo(n).file_size > 3_000_000:
            print('алгассан', n); continue
        data = z.read(n); w = wave.open(io.BytesIO(data)); a = array.array('h', w.readframes(w.getnframes())); step = int(w.getframerate() * .02)
        # Богино үгэнд loudnorm тохирохгүй тул ярианы чанга хэсгийн дундажаар тэгшилнэ
        frames = sorted((sum(x * x for x in a[i:i + step]) / step) ** .5 for i in range(0, len(a) - step, step)); top = frames[int(len(frames) * .6):]
        level = sum(top) / len(top) if top else 0; sec = len(a) / w.getframerate()
        if level < 60: print('ДУУГҮЙ', n); continue
        gain = min(5500 / level, 6.0); key = f'{m[1]}/{m[2]}'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '-', '-af', f'volume={gain:.3f},alimiter=limit=0.84:level=false,aresample=44100', '-ac', '1', '-b:a', '80k', '-map_metadata', '-1', str(ROOT / f'{key}.mp3')], input=data, check=True)
        if f"'{key}'" not in names: names = names.replace('\n];', f"\n  '{key}',\n];")
        added.append(key); print(key, f'{sec:.1f} сек', f'x{gain:.2f}', '(намуухан бичлэг)' if gain >= 6 else '')
    LIST.write_text(names, 'utf8'); print(len(added), 'бичлэг орлоо')

main(sys.argv[1], set(sys.argv[2].split(',')) if len(sys.argv) > 2 else set())
