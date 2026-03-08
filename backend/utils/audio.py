import base64


def decode_audio_chunk(data: str) -> bytes:
    return base64.b64decode(data)

