"""
Generates the promo voiceover with Kokoro-82M (v1.0, Apache-2.0), voice "af_heart".

Setup:
  pip install kokoro-onnx soundfile
  Download kokoro-v1.0.onnx and voices-v1.0.bin from
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0

Usage: python voiceover.py <model_dir> <out_dir>
"""
import sys
import soundfile as sf
from kokoro_onnx import Kokoro

LINES = [
    "Game night. Great friends... and that one player who takes forever.",
    "Meet Game Timer: the turn timer for every board game.",
    "Put your phone on the table. When your turn is over, just tap the screen, and the clock passes to the next player.",
    "Twenty popular games are ready to go, from Rummikub to Catan, each with the right time per turn.",
    "Set the time, choose your players, or add your own games.",
    "The last seconds tick down, an alarm sounds, and with two players, it becomes a chess clock.",
    "When the game ends, see who really took the longest.",
    "Game Timer. Free, offline, no ads. It's your turn.",
]

if __name__ == '__main__':
    model_dir, out_dir = sys.argv[1], sys.argv[2]
    kokoro = Kokoro(f'{model_dir}/kokoro-v1.0.onnx', f'{model_dir}/voices-v1.0.bin')
    for i, text in enumerate(LINES, 1):
        samples, sr = kokoro.create(text, voice='af_heart', speed=1.0, lang='en-us')
        sf.write(f'{out_dir}/l{i}.wav', samples, sr)
        print(f'l{i}.wav  {len(samples) / sr:.2f}s  {text}')
