/*
 * Browser APIs the app calls that jsdom does not implement. Each stand-in is the smallest thing that lets the app's
 * code run: none of them lays out, measures or downloads anything. Add one only for an API the app really uses.
 */

/**
 * useMediaQuery and the theme read media queries. No query matches, which is a wide screen with no preferences;
 * a test that needs another answer stubs window.matchMedia itself.
 */
function installMatchMedia(): void {
  if (typeof window.matchMedia === 'function') return
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  })
}

/** TodayPage measures its columns; jsdom has no layout, so nothing ever resizes. */
function installResizeObserver(): void {
  if (typeof window.ResizeObserver === 'function') return
  window.ResizeObserver = class implements ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

/** The application details page scrolls the current stage into view. */
function installScrollIntoView(): void {
  if (typeof Element.prototype.scrollIntoView === 'function') return
  Element.prototype.scrollIntoView = function scrollIntoView() {}
}

/** Downloading a document turns the response into an object URL; any unique "blob:" address will do. */
function installObjectUrls(): void {
  if (typeof URL.createObjectURL === 'function') return
  let lastId = 0
  URL.createObjectURL = () => {
    lastId += 1
    return `blob:${window.location.origin}/${lastId}`
  }
  URL.revokeObjectURL = () => {}
}

/**
 * The confirmation, quick add and next step dialogs are native <dialog>s opened with showModal. jsdom reflects the
 * open attribute but has neither showModal nor close, nor the Escape key of a modal dialog. As in a browser:
 * showModal opens it, close closes it and then fires "close" as a separate task, and Escape fires a cancelable
 * "cancel" on the topmost modal dialog and closes it unless that is prevented.
 */
function installDialog(): void {
  const prototype = HTMLDialogElement.prototype
  if (typeof prototype.showModal === 'function') return
  const modals: HTMLDialogElement[] = []

  prototype.show = function show(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  prototype.showModal = function showModal(this: HTMLDialogElement) {
    if (this.open) throw new DOMException('The dialog is already open.', 'InvalidStateError')
    if (!this.isConnected) throw new DOMException('The dialog is not in a document.', 'InvalidStateError')
    this.setAttribute('open', '')
    modals.push(this)
  }
  prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return
    this.removeAttribute('open')
    const index = modals.indexOf(this)
    if (index >= 0) modals.splice(index, 1)
    setTimeout(() => this.dispatchEvent(new Event('close')), 0)
  }

  document.addEventListener('keydown', (event) => {
    const topmost = modals.at(-1)
    if (event.key !== 'Escape' || !topmost) return
    const cancel = new Event('cancel', { cancelable: true })
    if (topmost.dispatchEvent(cancel)) topmost.close()
  })
}

export function installPolyfills(): void {
  installMatchMedia()
  installResizeObserver()
  installScrollIntoView()
  installObjectUrls()
  installDialog()
}
