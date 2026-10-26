import { Alert, Platform } from 'react-native';

/** Confirmation dialog: native alert on mobile, browser confirm on web (where Alert is a no-op). */
export function confirmDialog(opts: { title: string; message: string; confirmText: string; cancelText?: string; onConfirm: () => void; onCancel?: () => void }) {
  const { title, message, confirmText, cancelText = 'Cancel', onConfirm, onCancel } = opts;
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    else onCancel?.();
    return;
  }
  Alert.alert(title, message, [
    { text: cancelText, style: 'cancel', onPress: onCancel },
    { text: confirmText, style: 'destructive', onPress: onConfirm },
  ], { cancelable: true, onDismiss: onCancel });
}
