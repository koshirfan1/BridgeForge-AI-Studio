# Prints [[start, end, text], ...] as JSON. Needs: pip install faster-whisper
import json
import os
import sys

from faster_whisper import WhisperModel

model = WhisperModel(os.environ.get("BRIDGEFORGE_WHISPER_MODEL", "small"), device="cpu", compute_type="int8")
segments, _ = model.transcribe(sys.argv[1], vad_filter=True)
# json escapes non-ASCII, so Urdu survives the Windows console encoding.
print(json.dumps([[round(s.start, 2), round(s.end, 2), s.text.strip()] for s in segments]))
