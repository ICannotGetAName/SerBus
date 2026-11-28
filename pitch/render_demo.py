"""Render a pitch page (default pitch/serbus-demo.html) to an MP4 with a spoken narration track.

The page draws every frame as a pure function of time (window.render(t)), so the
video is rendered frame by frame: no dropped frames, no screen recorder.

Needs: macOS (the `say` command for the voice), Google Chrome, and
    pip install playwright imageio-ffmpeg
Run:
    python render_demo.py                 # writes serbus-demo.mp4 next to this file
    python render_demo.py --page demo_17_00.html   # writes demo_17_00.mp4
    python render_demo.py --fps 30 --voice Daniel --no-voice
"""
import argparse
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
PREFERRED_VOICES = ["Samantha", "Daniel", "Flo (英语（美国）)", "Eddy (英语（美国）)", "Alex"]
GERMAN_VOICES = ["Anna", "Petra", "Markus", "Yannick", "Helena", "Flo (德语（德国）)", "Eddy (德语（德国）)"]


def pick_voice(wanted, preferred=PREFERRED_VOICES):
    listing = subprocess.run(["say", "-v", "?"], capture_output=True, text=True).stdout
    names = [re.split(r"\s{2,}", line.strip())[0] for line in listing.splitlines() if line.strip()]
    for name in [wanted] + preferred if wanted else preferred:
        if name in names:
            return name
    return None


def duration_of(path):
    out = subprocess.run([FFMPEG, "-i", str(path)], capture_output=True, text=True).stderr
    h, m, s = re.search(r"Duration: (\d+):(\d+):([\d.]+)", out).groups()
    return int(h) * 3600 + int(m) * 60 + float(s)


def build_voice(narration, total, voice, rate, work, german=None):
    """One clip per line, placed at its start time. Returns (wav path, durations).
    A line whose third item is "de" is read by the German voice when there is one."""
    clips, durations = [], []
    for i, line in enumerate(narration):
        start, text = line[0], line[1]
        lang = line[2] if len(line) > 2 else "en"
        who = german if lang == "de" and german else voice
        clip = work / f"line{i:02d}.aiff"
        subprocess.run(["say", "-v", who, "-r", str(rate), "-o", str(clip), text], check=True)
        clips.append((start, clip))
        durations.append(duration_of(clip))
    for i, line in enumerate(narration):
        start = line[0]
        end = start + durations[i]
        nxt = narration[i + 1][0] if i + 1 < len(narration) else total
        if end > nxt:
            print(f"  warning: line {i} runs {end - nxt:.1f}s into the next one", file=sys.stderr)
    cmd = [FFMPEG, "-y", "-loglevel", "error"]
    for _, clip in clips:
        cmd += ["-i", str(clip)]
    parts = [f"[{i}:a]aresample=48000,adelay={int(s * 1000)}:all=1[a{i}]" for i, (s, _) in enumerate(clips)]
    mix = "".join(f"[a{i}]" for i in range(len(clips)))
    parts.append(f"{mix}amix=inputs={len(clips)}:normalize=0,apad,atrim=0:{total}[out]")
    wav = work / "voice.wav"
    cmd += ["-filter_complex", ";".join(parts), "-map", "[out]", "-ac", "2", str(wav)]
    subprocess.run(cmd, check=True)
    return wav, durations


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--page", default="serbus-demo.html", help="HTML file next to this script")
    ap.add_argument("--out", default=None, help="defaults to the page name with .mp4")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--voice", default=None)
    ap.add_argument("--rate", type=int, default=172, help="words per minute for the voice")
    ap.add_argument("--no-voice", action="store_true")
    args = ap.parse_args()

    source = HERE / args.page
    out = args.out or str(source.with_suffix(".mp4"))
    # The published-artifact skeleton is added by the host; locally we wrap the fragment ourselves.
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        wrapped = work / "page.html"
        # <base> keeps relative files (film/three.min.js and the city data) loading from next to the page.
        wrapped.write_text(
            '<!doctype html><html><head><meta charset="utf-8">'
            f'<base href="{source.parent.as_uri()}/">'
            '<meta name="viewport" content="width=device-width, initial-scale=1"></head><body>'
            + source.read_text(encoding="utf-8")
            + "</body></html>",
            encoding="utf-8",
        )
        page_url = wrapped.as_uri() + "?record"

        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
            page.goto(page_url, wait_until="networkidle")
            page.evaluate("document.fonts.ready")
            total = page.evaluate("DURATION")
            narration = page.evaluate("NARRATION")

            audio = None
            if not args.no_voice and narration:
                voice = pick_voice(args.voice)
                if voice:
                    print(f"voice: {voice}")
                    german = pick_voice(None, GERMAN_VOICES)
                    print(f"german voice: {german}")
                    audio, durations = build_voice(narration, total, voice, args.rate, work, german)
                    page.evaluate("d => { window.NARR_DUR = d; }", durations)
                else:
                    print("no English voice found; rendering without narration", file=sys.stderr)

            cmd = [FFMPEG, "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(args.fps),
                   "-c:v", "mjpeg", "-i", "-"]
            if audio:
                cmd += ["-i", str(audio)]
            cmd += ["-vf", "scale=in_range=pc:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-color_range", "tv",
                    "-r", str(args.fps), "-movflags", "+faststart"]
            if audio:
                cmd += ["-c:a", "aac", "-b:a", "160k"]
            cmd += ["-t", str(total), out]
            enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

            frames = int(total * args.fps)
            for i in range(frames):
                page.evaluate("t => render(t)", i / args.fps)
                enc.stdin.write(page.screenshot(type="jpeg", quality=92))
                if i % (args.fps * 10) == 0:
                    print(f"  {i / args.fps:5.0f}s / {total:.0f}s", flush=True)
            enc.stdin.close()
            enc.wait()
            browser.close()
    print(f"wrote {out}")


if __name__ == "__main__":
    main()
