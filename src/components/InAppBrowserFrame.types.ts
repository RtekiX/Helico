import type { InAppBrowserTarget } from '../utils/webLinks';

export interface InAppBrowserFrameHandle {
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
}

export interface InAppBrowserNavState {
  canGoBack: boolean;
  canGoForward: boolean;
  url?: string;
  title?: string;
}

export interface InAppBrowserFrameProps {
  target: InAppBrowserTarget;
  onProgress: (progress: number) => void;
  onNavChange: (state: InAppBrowserNavState) => void;
  onLoadEnd: () => void;
  onOpenExternal: () => void;
  onCopyUrl: () => void;
  copied: boolean;
}
