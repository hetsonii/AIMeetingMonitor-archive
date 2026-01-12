from Crypto.Cipher import AES
from Crypto.Util.Padding import pad
from Crypto.Util.Padding import unpad
import getpass
import argparse
import hashlib
import sys
import secrets
from datetime import datetime, timezone

def aes256cbc_encrypt(data: bytes, key: bytes) -> bytes:
    """
    Encrypt raw bytes with AES-256-CBC (no salt, no key derivation).
    key must be 32 bytes, iv must be 16 bytes.
    """
    if len(key) != 32:
        raise ValueError("Key must be 32 bytes (256 bits)")

    cipher = AES.new(key, AES.MODE_CBC, b"abcdef9876543210")
    ciphertext = cipher.encrypt(pad(data, AES.block_size))
    return ciphertext

def aes256cbc_decrypt(ciphertext: bytes, key: bytes) -> bytes:
    cipher = AES.new(key, AES.MODE_CBC, b"abcdef9876543210")
    plaintext = unpad(cipher.decrypt(ciphertext), AES.block_size)
    return plaintext

def main():
    p = argparse.ArgumentParser(description="AES-256-CBC stream encrypt/decrypt (stdin -> stdout).")
    group = p.add_mutually_exclusive_group(required=True)
    group.add_argument("-e", "--encrypt", action="store_true", help="Encrypt from stdin -> stdout")
    group.add_argument("-d", "--decrypt", action="store_true", help="Decrypt from stdin -> stdout")
    args = p.parse_args()
    if args.encrypt:
        password = getpass.getpass("Enter encryption key: ")
        password = hashlib.sha256(password.encode()).digest()
        data = sys.stdin.buffer.read()
        encrypted = aes256cbc_encrypt(data, password)
        sys.stdout.buffer.write(encrypted)
    elif args.decrypt:
        password = getpass.getpass("Enter decryption key: ")
        password = hashlib.sha256(password.encode()).digest()
        data = sys.stdin.buffer.read()
        decrypted = aes256cbc_decrypt(data, password)
        sys.stdout.buffer.write(decrypted)

def get_unique_token(email: str):
    salt = secrets.token_bytes(32).hex()
    unique_token = hashlib.sha256((salt+email+datetime.now(timezone.utc).isoformat()).encode()).digest()
    return unique_token


def hash_with_salt(salt, value):
    return hashlib.pbkdf2_hmac('sha256',bytes(value,'utf-8'), salt, 100, dklen=32).hex()

def add_hash_to_secqs(secqs):
    for item in secqs:
        item["question"] = item["question"].strip()
        item["answer"] = item["answer"].strip()
        salt = secrets.token_bytes(32)
        item["salt"] = salt.hex()
        item["answer_hash"] = hash_with_salt(salt, item["answer"])

def compare_secqs(u, secqs):
    try:
        for q in u.security_questions:
            found = False
            for item in secqs:
                if q.question == item["question"].strip():
                    ahash = hash_with_salt(bytes.fromhex(q.salt), item["answer"].strip())
                    if ahash == q.answer_hash:
                        found = True
                        break
            if not found:
                return False
        return True
    except Exception:
        return False

def hash_password(password):
    salt = secrets.token_bytes(32)
    pwd_hash = hash_with_salt(salt, password)
    return salt.hex(), pwd_hash

if __name__ == "__main__":
    main()