"""Synthetic cue-sheet regression tests; the all-style matrix runs at 8 kHz."""
import json
from pathlib import Path
import subprocess
import sys
import wave

import numpy as np
import pytest

from music import PEAK, STYLES, _tempo, render, style_for, write_wav


ROOT = Path(__file__).resolve().parent
ENTRIES = json.loads((ROOT / 'fixtures' / 'cues.json').read_text(encoding='utf-8'))
SR = 8000


def rms(audio):
    return float(np.sqrt(np.mean(audio.astype(np.float64) ** 2)))


def window(audio, start, stop, sr=SR):
    return audio[round(start * sr):round(stop * sr)]


def assert_audio(audio, cues, sr):
    times = {cue['kind']:cue['t'] for cue in cues}
    assert audio.shape == (round(times['END'] * sr), 2)
    assert audio.dtype == np.float32
    assert np.isfinite(audio).all()
    assert float(np.max(np.abs(audio))) <= PEAK
    drop = rms(window(audio, times['DROP'], times['OUTRO'], sr))
    assert 10 ** (-16 / 20) <= drop <= 10 ** (-10 / 20)
    tension = rms(window(audio, times['TENSION'], times['DROP'], sr))
    assert tension <= drop * 10 ** (-18 / 20)
    gap = window(audio, times['DROP'] - .120, times['DROP'], sr)
    assert rms(gap) < 10 ** (-50 / 20)
    assert not np.any(gap)
    attack = rms(window(audio, times['DROP'], times['DROP'] + .050, sr))
    assert attack > 10 ** (-16 / 20)
    tail = rms(window(audio, times['OUTRO'], times['END'], sr))
    assert tail <= drop * 10 ** (-6 / 20)
    assert not np.any(audio[-round(.010 * sr):])
    assert np.any(audio[:, 0] != audio[:, 1])


@pytest.mark.parametrize('index', range(len(ENTRIES)))
@pytest.mark.parametrize('style', STYLES)
def test_all_fixture_arrangements(index, style):
    cues = ENTRIES[index]['cues']
    audio = render(cues, style, 2026 + index, SR)
    assert_audio(audio, cues, SR)
    # Every title slam and result has a substantial transient, including when
    # more than one HOOK occurs. Exact cue samples need a short attack ramp.
    for cue in cues:
        if cue['kind'] in ('HOOK', 'FINISH'):
            assert rms(window(audio, cue['t'], cue['t'] + .05)) > .02


@pytest.mark.parametrize('style', STYLES)
def test_determinism(style):
    cues = ENTRIES[7]['cues']
    a = render(cues, style, 311, SR)
    assert np.array_equal(a, render(cues, style, 311, SR))
    assert not np.array_equal(a, render(cues, style, 312, SR))
    # Render calls must not reseed NumPy's legacy global generator.
    np.random.seed(71)
    expected = np.random.random(3)
    np.random.seed(71)
    render(cues, style, 10, SR)
    assert np.array_equal(np.random.random(3), expected)


@pytest.mark.parametrize('vibe, expected', [
    ('PHONK', 'phonk'), ('a villain enters', 'phonk'),
    ('assassin', 'phonk'), ('quiet menace', 'phonk'),
    ('sucker-punch', 'phonk'), ('swagger', 'phonk'), ('doom', 'phonk'),
    ('comedy', 'playful'), ('MEME', 'playful'), ('cartoon', 'playful'),
    ('playful', 'playful'), ('smirk', 'playful'), ('con job', 'playful'),
    ('sneaky', 'playful'), ('a sneaky villain', 'phonk'),
    ('epic and thoughtful', 'cinematic'), ('', 'cinematic'),
])
def test_style_for(vibe, expected):
    assert style_for(vibe) == expected


@pytest.mark.parametrize('index', range(len(ENTRIES)))
def test_tempo_bar_alignment(index):
    times = {cue['kind']:cue['t'] for cue in ENTRIES[index]['cues']}
    duration = times['DROP'] - times['REVEAL']
    bpm = _tempo(times['REVEAL'], times['DROP'])
    assert 120 <= bpm <= 160
    # These synthetic fixtures all admit exact whole-bar alignment in the range.
    bars = duration * bpm / 240
    assert bars == pytest.approx(round(bars), abs=1e-10)


def test_tempo_when_exact_alignment_is_impossible():
    assert _tempo(0, .1) == 160
    assert 120 <= _tempo(0, 2) <= 160


@pytest.mark.parametrize('kind', ['HOOK', 'BEAT', 'BADGE', 'BRIDGE', 'FINAL', 'FINISH'])
def test_cue_events_change_audio_at_the_cue(kind):
    cues = ENTRIES[0]['cues']
    chosen = next(cue for cue in cues if cue['kind'] == kind)
    without = [cue for cue in cues if cue is not chosen]
    # Removing synthesis events can change the master gain, so compare local
    # waveform shape after fitting a gain rather than comparing raw levels.
    a = render(cues, 'phonk', 91, SR)
    b = render(without, 'phonk', 91, SR)
    a = window(a, chosen['t'], chosen['t'] + .04).astype(float).ravel()
    b = window(b, chosen['t'], chosen['t'] + .04).astype(float).ravel()
    fitted = np.dot(a, b) / max(np.dot(b, b), 1e-12)
    assert rms(a - fitted * b) > .0001


@pytest.mark.parametrize('index, style', [(0, 'phonk'), (1, 'cinematic'), (2, 'playful')])
def test_48000_path(index, style):
    cues = ENTRIES[index]['cues']
    audio = render(cues, style, 2026 + index)
    assert_audio(audio, cues, 48000)
    # Keep subsonic energy modest and verify the 30 Hz high-pass is effective.
    start = round(next(c['t'] for c in cues if c['kind'] == 'DROP') * 48000)
    stop = round(next(c['t'] for c in cues if c['kind'] == 'OUTRO') * 48000)
    segment = audio[start:stop].mean(axis=1)
    spectrum = np.abs(np.fft.rfft(segment * np.hanning(len(segment)))) ** 2
    freq = np.fft.rfftfreq(len(segment), 1 / 48000)
    assert spectrum[freq < 30].sum() / spectrum.sum() < .08


def test_wav_pcm_roundtrip(tmp_path):
    audio = np.array([[0., .5], [-.5, 1.], [-1., 0.]], dtype=np.float32)
    path = tmp_path / 'pcm.wav'
    write_wav(path, audio, SR)
    with wave.open(str(path), 'rb') as wav:
        assert (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(),
                wav.getnframes(), wav.getcomptype()) == (2, 2, SR, 3, 'NONE')
        pcm = np.frombuffer(wav.readframes(3), dtype='<i2').reshape(-1, 2)
    assert np.max(np.abs(pcm / 32767. - audio)) <= .5 / 32767


def test_cli_all_and_selected(tmp_path):
    # Use three unmodified fixture entries to exercise CLI iteration and all
    # output metadata without rendering the entire 48 kHz matrix again.
    fixture = tmp_path / 'cues.json'
    fixture.write_text(json.dumps(ENTRIES[:3]), encoding='utf-8')
    all_dir, one_dir = tmp_path / 'all', tmp_path / 'one'
    command = [sys.executable, str(ROOT / 'music.py'), str(fixture)]
    subprocess.run(command + [str(all_dir)], check=True, capture_output=True)
    subprocess.run(command + [str(one_dir), '--id', str(ENTRIES[1]['id'])],
                   check=True, capture_output=True)
    assert {p.name for p in all_dir.iterdir()} == {f"{e['id']}.wav" for e in ENTRIES[:3]}
    assert len(list(one_dir.iterdir())) == 1
    selected = f"{ENTRIES[1]['id']}.wav"
    assert (one_dir / selected).read_bytes() == (all_dir / selected).read_bytes()
    for entry in ENTRIES[:3]:
        with wave.open(str(all_dir / f"{entry['id']}.wav"), 'rb') as wav:
            end = next(c['t'] for c in entry['cues'] if c['kind'] == 'END')
            assert wav.getnframes() == round(end * 48000)
            assert wav.getnchannels() == 2
            assert wav.getsampwidth() == 2
            assert wav.getframerate() == 48000
    result = subprocess.run(command + [str(tmp_path / 'missing'), '--id', 'absent-id'],
                            capture_output=True)
    assert result.returncode != 0
    assert not (tmp_path / 'missing').exists()


@pytest.mark.parametrize('style, sr', [('unknown', SR), ('phonk', 0), ('phonk', 3999)])
def test_invalid_render_arguments(style, sr):
    with pytest.raises(ValueError):
        render(ENTRIES[0]['cues'], style, 0, sr)


def test_invalid_timeline():
    cues = ENTRIES[0]['cues']
    with pytest.raises(ValueError):
        render([c for c in cues if c['kind'] != 'END'], 'phonk', 0, SR)
    with pytest.raises(ValueError):
        render(cues + [{'kind': 'BADGE', 't': float('nan')}], 'phonk', 0, SR)
    with pytest.raises(ValueError):
        render(cues + [{'kind': 'BADGE', 't': 10000}], 'phonk', 0, SR)


# These small validation cases complement the synthesis matrix above: a score
# must not silently accept a corrupted cue sheet or serialize invalid PCM.
@pytest.fixture
def short_timeline():
    return [{'kind': kind, 't': float(i)} for i, kind in enumerate(
        ['REVEAL', 'TENSION', 'DROP', 'OUTRO', 'END'])]


def test_timeline_accepts_zero_start_repeated_events_and_end_boundary(short_timeline):
    from music import _timeline

    cues = short_timeline + [{'kind': 'HOOK', 't': 0}, {'kind': 'HOOK', 't': 0},
                             {'kind': 'BADGE', 't': 4}]
    assert _timeline(cues) == {'REVEAL': 0, 'TENSION': 1, 'DROP': 2, 'OUTRO': 3, 'END': 4}


@pytest.mark.parametrize('kind', ['REVEAL', 'TENSION', 'DROP', 'OUTRO', 'END'])
def test_timeline_rejects_each_missing_or_duplicate_structural_cue(short_timeline, kind):
    from music import _timeline

    with pytest.raises(ValueError, match='are required'):
        _timeline([c for c in short_timeline if c['kind'] != kind])
    original = next(c for c in short_timeline if c['kind'] == kind)
    with pytest.raises(ValueError, match='Duplicate structural cue'):
        _timeline(short_timeline + [dict(original)])


@pytest.mark.parametrize('index', range(4))
def test_timeline_rejects_equal_and_reversed_section_boundaries(short_timeline, index):
    from music import _timeline

    for shift in [0, -0.25]:
        bad = [dict(c) for c in short_timeline]
        bad[index + 1]['t'] = bad[index]['t'] + shift
        with pytest.raises(ValueError):
            _timeline(bad)


@pytest.mark.parametrize('cue', [
    {'kind': 'UNKNOWN', 't': 1}, {'kind': 'HOOK', 't': -0.001},
    {'kind': 'HOOK', 't': float('nan')}, {'kind': 'HOOK', 't': float('inf')},
    {'kind': 'HOOK', 't': -float('inf')}, {'kind': 'BADGE', 't': 4.001},
])
def test_timeline_rejects_one_corrupted_event(short_timeline, cue):
    from music import _timeline

    with pytest.raises(ValueError):
        _timeline(short_timeline + [cue])


@pytest.mark.parametrize('audio', [
    np.zeros(2), np.zeros((2, 1)), np.zeros((2, 3)), np.zeros((2, 2, 1)),
    np.array([[0., float('nan')]]), np.array([[float('inf'), 0.]]),
])
def test_wav_rejects_wrong_shape_and_nonfinite_samples_before_writing(tmp_path, audio):
    path = tmp_path / 'invalid.wav'
    with pytest.raises(ValueError, match='finite.*samples, 2'):
        write_wav(path, audio, SR)
    assert not path.exists()


@pytest.mark.parametrize('sr', [0, -1, 8000.5])
def test_wav_rejects_invalid_sample_rate_before_writing(tmp_path, sr):
    path = tmp_path / 'invalid.wav'
    with pytest.raises(ValueError, match='positive integer'):
        write_wav(path, np.zeros((2, 2)), sr)
    assert not path.exists()


def test_wav_clips_overload_instead_of_wrapping_signed_pcm(tmp_path):
    path = tmp_path / 'clipped.wav'
    write_wav(path, np.array([[2., -2.], [0., 0.5]]), SR)
    with wave.open(str(path), 'rb') as wav:
        assert (wav.getnframes(), wav.getnchannels(), wav.getsampwidth(),
                wav.getframerate()) == (2, 2, 2, SR)
        pcm = np.frombuffer(wav.readframes(2), dtype='<i2').reshape(2, 2)
    np.testing.assert_array_equal(pcm, [[32767, -32767], [0, 16384]])


def test_music_cli_rejects_truncated_json_before_creating_outputs(tmp_path, monkeypatch):
    import music

    cues = tmp_path / 'truncated.json'
    cues.write_text('[{"id": "test", "cues": [', encoding='utf-8')
    out = tmp_path / 'output'
    monkeypatch.setattr(sys, 'argv', ['music.py', str(cues), str(out)])
    with pytest.raises(json.JSONDecodeError):
        music.main()
    assert not out.exists()


def test_move_cue_adds_a_piece_landing_at_the_cue():
    cues = ENTRIES[0]['cues']
    times = {cue['kind']: cue['t'] for cue in cues}
    t = round((times['REVEAL'] + times['TENSION']) / 2, 2)
    a = render(cues + [{'t': t, 'kind': 'MOVE', 'text': ''}], 'phonk', 91, SR)
    b = render(cues, 'phonk', 91, SR)
    a = window(a, t, t + .04).astype(float).ravel()
    b = window(b, t, t + .04).astype(float).ravel()
    fitted = np.dot(a, b) / max(np.dot(b, b), 1e-12)
    assert rms(a - fitted * b) > .0001


def test_move_cues_leave_the_rest_of_the_score_unchanged():
    cues = ENTRIES[0]['cues']
    times = {cue['kind']: cue['t'] for cue in cues}
    t = round((times['REVEAL'] + times['TENSION']) / 2, 2)
    a = render(cues + [{'t': t, 'kind': 'MOVE', 'text': ''}], 'phonk', 91, SR)
    b = render(cues, 'phonk', 91, SR)
    # the piece sound has its own noise source, so every other event is identical
    # before the cue (the master gain is solved on the drop, which the cue precedes)
    assert np.allclose(window(a, 0, t - .2), window(b, 0, t - .2), rtol=0, atol=1e-9)


@pytest.mark.parametrize('style', STYLES)
def test_the_riff_plays_from_the_first_frame_before_the_board_appears(style):
    # no dead air while the intro card holds: the melody starts alone, the beat joins at REVEAL
    cues = [cue for cue in ENTRIES[0]['cues'] if cue['kind'] != 'HOOK']
    times = {cue['kind']: cue['t'] for cue in cues}
    audio = render(cues, style, 5, SR)
    drop = rms(window(audio, times['DROP'], times['OUTRO']))
    assert rms(window(audio, .05, times['REVEAL'] - .05)) > drop * 10 ** (-14 / 20)


def test_the_beat_takes_over_from_the_intro_riff_without_a_dip():
    cues = [cue for cue in ENTRIES[0]['cues'] if cue['kind'] != 'HOOK']
    times = {cue['kind']: cue['t'] for cue in cues}
    audio = render(cues, 'phonk', 5, SR)
    before = rms(window(audio, times['REVEAL'] - .9, times['REVEAL']))
    after = rms(window(audio, times['REVEAL'], times['REVEAL'] + .9))
    assert after > before * 10 ** (-3 / 20)
