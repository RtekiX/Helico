import { Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';

export async function copyText(text: string): Promise<boolean> {
  if (!text) return false;

  if (Platform.OS === 'web') {
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        navigator.clipboard.writeText
      ) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }

    try {
      if (typeof document !== 'undefined') {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', 'true');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        return ok;
      }
    } catch {
      return false;
    }
    return false;
  }

  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    try {
      await Share.share({ message: text });
      return true;
    } catch {
      return false;
    }
  }
}

export async function readClipboardText(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        navigator.clipboard.readText
      ) {
        const val = await navigator.clipboard.readText();
        return val && val.trim() ? val : null;
      }
    } catch {
      return null;
    }
    return null;
  }

  try {
    const val = await Clipboard.getStringAsync();
    return val && val.trim() ? val : null;
  } catch {
    return null;
  }
}
