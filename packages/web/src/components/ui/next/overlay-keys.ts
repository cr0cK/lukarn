import {
  cloneElement,
  createContext,
  createElement,
  type ForwardedRef,
  isValidElement,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefCallback,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const OVERLAY_NAVIGATION_KEYS = new Set([
  'Escape',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'Enter',
  ' ',
]);

/**
 * Stops propagation of Escape, navigation keys, and single-key shortcuts from
 * open floating overlays so underlying `window` listeners (such as the Lightbox
 * viewer) never navigate or close underneath.
 */
export function stopOverlayKeyPropagation(
  event: KeyboardEvent | ReactKeyboardEvent<HTMLElement>,
): void {
  if (
    OVERLAY_NAVIGATION_KEYS.has(event.key) ||
    (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey)
  ) {
    event.stopPropagation();
  }
}

interface ActiveOverlayEntry {
  id: symbol;
  parentId: symbol | null;
  contentEl: HTMLElement | null;
  isModal: boolean;
  trapsFocus: boolean;
  onEscape: (event: KeyboardEvent) => void;
}

const activeOverlays: ActiveOverlayEntry[] = [];
const activeModalRoots: Array<{
  id: symbol;
  ancestorIds: readonly symbol[];
}> = [];
const managedHiddenEls = new Set<Element>();
const managedRevealedEls = new Set<Element>();
const appOwnedAriaHiddenEls = new Set<Element>();
const managedHostObservers: MutationObserver[] = [];
const stackingObservers: MutationObserver[] = [];
const managedPortalHosts = new Set<HTMLElement>();
interface TooltipPortalMeta {
  parentId: symbol | null;
  requestedTarget: HTMLElement | null;
}

const tooltipPortalMap = new Map<HTMLElement, TooltipPortalMeta>();
const visibilitySubscribers = new Set<() => void>();
const originalToastViewportZIndex = new WeakMap<HTMLElement, string>();
const promotedThemeRestore = new WeakMap<HTMLElement, () => void>();
let preEffectAriaObserver: MutationObserver | null = null;
let modalFocusTrapListener: ((event: FocusEvent) => void) | null = null;
let lastModalFocusTarget: HTMLElement | null = null;
let restoringModalFocus = false;

function setToastViewportZIndex(viewport: HTMLElement, zIndex: string | null): void {
  if (zIndex === null) {
    if (!originalToastViewportZIndex.has(viewport)) return;
    const saved = originalToastViewportZIndex.get(viewport)!;
    originalToastViewportZIndex.delete(viewport);
    if (saved) {
      viewport.style.zIndex = saved;
    } else {
      viewport.style.removeProperty('z-index');
    }
    return;
  }
  if (!originalToastViewportZIndex.has(viewport)) {
    originalToastViewportZIndex.set(viewport, viewport.style.zIndex);
  }
  viewport.style.zIndex = zIndex;
}

function getParsedZIndex(el: HTMLElement): number | null {
  const computedRaw = getComputedStyle(el).zIndex;
  const raw =
    typeof computedRaw === 'string' && computedRaw.trim() !== ''
      ? computedRaw.trim()
      : el.style.zIndex;
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function readCssProp(
  inline: CSSStyleDeclaration,
  computed: CSSStyleDeclaration,
  prop: keyof CSSStyleDeclaration,
  cssName?: string,
): string {
  const computedVal = computed[prop];
  if (typeof computedVal === 'string' && computedVal.trim() !== '') {
    return computedVal.trim();
  }
  if (cssName) {
    const computedP = computed.getPropertyValue(cssName).trim();
    if (computedP !== '') return computedP;
  }
  const inlineVal = inline[prop];
  if (typeof inlineVal === 'string' && inlineVal.trim() !== '') {
    return inlineVal.trim();
  }
  if (cssName) {
    const inlineP = inline.getPropertyValue(cssName).trim();
    if (inlineP !== '') return inlineP;
  }
  return '';
}

function getLayoutParentDisplay(el: HTMLElement): string {
  let parent = el.parentElement;
  while (parent && parent !== document.documentElement) {
    const display = readCssProp(parent.style, getComputedStyle(parent), 'display', 'display');
    if (display !== 'contents') {
      return display.toLowerCase();
    }
    parent = parent.parentElement;
  }
  return '';
}

function getStackingOrderIfContext(el: HTMLElement): number | null {
  const inline = el.style;
  const computed = getComputedStyle(el);
  const pos = (readCssProp(inline, computed, 'position', 'position') || 'static').toLowerCase();
  const zRaw = readCssProp(inline, computed, 'zIndex', 'z-index');
  const parsedZ = Number.parseInt(zRaw, 10);
  const hasNumericZ = !Number.isNaN(parsedZ);

  if (pos === 'fixed' || pos === 'sticky') {
    return hasNumericZ ? parsedZ : 0;
  }
  const parentDisplay = getLayoutParentDisplay(el);
  const isFlexOrGridItem =
    parentDisplay === 'flex' ||
    parentDisplay === 'inline-flex' ||
    parentDisplay === 'grid' ||
    parentDisplay === 'inline-grid';

  if (hasNumericZ && (pos !== 'static' || isFlexOrGridItem)) {
    return parsedZ;
  }

  const transform = readCssProp(inline, computed, 'transform', 'transform');
  const translate = readCssProp(inline, computed, 'translate', 'translate');
  const scale = readCssProp(inline, computed, 'scale', 'scale');
  const rotate = readCssProp(inline, computed, 'rotate', 'rotate');
  const transformStyle = readCssProp(inline, computed, 'transformStyle', 'transform-style');
  const opacity = readCssProp(inline, computed, 'opacity', 'opacity');
  const filter = readCssProp(inline, computed, 'filter', 'filter');
  const backdropFilter = readCssProp(inline, computed, 'backdropFilter', 'backdrop-filter');
  const perspective = readCssProp(inline, computed, 'perspective', 'perspective');
  const clipPath = readCssProp(inline, computed, 'clipPath', 'clip-path');
  const mask = readCssProp(inline, computed, 'mask', 'mask');
  const maskImage = readCssProp(inline, computed, 'maskImage', 'mask-image');
  const isolation = readCssProp(inline, computed, 'isolation', 'isolation').toLowerCase();
  const mixBlendMode = readCssProp(inline, computed, 'mixBlendMode', 'mix-blend-mode');
  const contain = readCssProp(inline, computed, 'contain', 'contain').toLowerCase();
  const containerType = readCssProp(
    inline,
    computed,
    'containerType',
    'container-type',
  ).toLowerCase();
  const willChange = readCssProp(inline, computed, 'willChange', 'will-change').toLowerCase();

  const isActive = (val: string, neutral = 'none'): boolean =>
    val !== '' && val.toLowerCase() !== neutral;
  const parsedOpacity = Number(opacity);
  const hasTranslucentOpacity =
    opacity !== '' && opacity !== '1' && !Number.isNaN(parsedOpacity) && parsedOpacity < 1;

  const createsContext =
    isActive(transform) ||
    isActive(translate) ||
    isActive(scale) ||
    isActive(rotate) ||
    transformStyle.toLowerCase() === 'preserve-3d' ||
    hasTranslucentOpacity ||
    isActive(filter) ||
    isActive(backdropFilter) ||
    isActive(perspective) ||
    isActive(clipPath) ||
    isActive(mask) ||
    isActive(maskImage) ||
    isolation === 'isolate' ||
    isActive(mixBlendMode, 'normal') ||
    /\b(layout|paint|strict|content)\b/.test(contain) ||
    /\b(size|inline-size)\b/.test(containerType) ||
    /\b(transform|translate|scale|rotate|opacity|filter|z-index|backdrop-filter|perspective|isolation|mix-blend-mode|clip-path|mask)\b/.test(
      willChange,
    );

  if (!createsContext) return null;
  return 0;
}

function findLowestCommonAncestor(a: Element, b: Element): Element {
  const ancestorsA = new Set<Element>();
  for (let cur: Element | null = a; cur; cur = cur.parentElement) {
    ancestorsA.add(cur);
  }
  for (let cur: Element | null = b; cur; cur = cur.parentElement) {
    if (ancestorsA.has(cur)) return cur;
  }
  return document.body;
}

function getOutermostStackingContextUntil(
  host: HTMLElement,
  stopAt: Element,
): { node: HTMLElement; zOrder: number; trappedAboveHost: boolean } {
  let outerNode: HTMLElement = host;
  let outerZ: number = getStackingOrderIfContext(host) ?? getHostCeiling(host);
  let trappedAboveHost = false;
  for (
    let el = host.parentElement;
    el && el !== stopAt && el !== document.body && el !== document.documentElement;
    el = el.parentElement
  ) {
    const z = getStackingOrderIfContext(el);
    if (z !== null) {
      outerNode = el;
      outerZ = z;
      trappedAboveHost = true;
    }
  }
  return { node: outerNode, zOrder: outerZ, trappedAboveHost };
}

function getHostCeiling(portalHost: HTMLElement | null): number {
  if (!portalHost || !portalHost.isConnected) return 50;
  let ceiling = getParsedZIndex(portalHost) ?? 0;
  for (const childEl of portalHost.querySelectorAll<HTMLElement>(
    '[data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="sheet-content"], [data-slot="responsive-dialog"], [data-slot="popover-content"], [data-slot="dropdown-menu-content"], [data-slot="dropdown-menu-sub-content"], [data-slot="select-content"], [data-slot="tooltip-content"], [data-radix-popper-content-wrapper], [data-slot="dialog-overlay"], [data-slot="alert-dialog-overlay"], [data-slot="sheet-overlay"]',
  )) {
    ceiling = Math.max(ceiling, getParsedZIndex(childEl) ?? 0);
  }
  for (
    let el = portalHost.parentElement;
    el && el !== document.body && el !== document.documentElement;
    el = el.parentElement
  ) {
    const z = getStackingOrderIfContext(el);
    if (z !== null) {
      ceiling = z;
    }
  }
  return ceiling;
}

function wouldBackgroundPaintOverForeground(bgHost: HTMLElement, fgHost: HTMLElement): boolean {
  if (bgHost === fgHost || bgHost.contains(fgHost) || fgHost.contains(bgHost)) {
    return false;
  }
  const lca = findLowestCommonAncestor(bgHost, fgHost);
  const fgOuter = getOutermostStackingContextUntil(fgHost, lca);
  if (!fgOuter.trappedAboveHost) {
    return false;
  }
  const bgOuter = getOutermostStackingContextUntil(bgHost, lca);
  if (bgOuter.zOrder > fgOuter.zOrder) {
    return true;
  }
  if (bgOuter.zOrder < fgOuter.zOrder) {
    return false;
  }
  return Boolean(
    fgOuter.node.compareDocumentPosition(bgOuter.node) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
}

function getOutermostAncestorsContextUntil(
  target: HTMLElement,
  stopAt: Element,
): { node: HTMLElement; zOrder: number; trapped: boolean } {
  let outerNode: HTMLElement = target;
  let outerZ = 0;
  let trapped = false;
  for (
    let el: HTMLElement | null = target;
    el && el !== stopAt && el !== document.body && el !== document.documentElement;
    el = el.parentElement
  ) {
    const z = getStackingOrderIfContext(el);
    if (z !== null) {
      outerNode = el;
      outerZ = z;
      trapped = true;
    }
  }
  return { node: outerNode, zOrder: outerZ, trapped };
}

function wouldExposedCoverTargetContainer(
  exposedHosts: readonly HTMLElement[],
  requestedTarget: HTMLElement,
): boolean {
  for (const exposedHost of exposedHosts) {
    if (
      requestedTarget === exposedHost ||
      requestedTarget.contains(exposedHost) ||
      exposedHost.contains(requestedTarget)
    ) {
      continue;
    }
    const lca = findLowestCommonAncestor(exposedHost, requestedTarget);
    const targetOuter = getOutermostAncestorsContextUntil(requestedTarget, lca);
    if (!targetOuter.trapped) {
      continue;
    }
    const exposedOuter = getOutermostStackingContextUntil(exposedHost, lca);
    if (exposedOuter.zOrder > targetOuter.zOrder) {
      return true;
    }
    if (
      exposedOuter.zOrder === targetOuter.zOrder &&
      Boolean(
        targetOuter.node.compareDocumentPosition(exposedOuter.node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    ) {
      return true;
    }
  }
  return false;
}

const PROMOTED_THEME_CLASSES = ['theme-dark', 'theme-light'] as const;

function clearPromotedThemeScope(tipHost: HTMLElement): void {
  const restore = promotedThemeRestore.get(tipHost);
  if (restore) {
    promotedThemeRestore.delete(tipHost);
    restore();
  }
}

function collectCssCustomPropNamesFromRules(rules: CSSRuleList, names: Set<string>): void {
  for (let i = 0; i < rules.length; i += 1) {
    const rule = rules[i];
    if (!rule) continue;
    if ('style' in rule && rule.style && typeof rule.style === 'object') {
      const style = rule.style as CSSStyleDeclaration;
      for (let j = 0; j < style.length; j += 1) {
        const prop = style[j];
        if (prop && prop.startsWith('--')) {
          names.add(prop);
        }
      }
    }
    if ('cssRules' in rule) {
      try {
        collectCssCustomPropNamesFromRules((rule as CSSGroupingRule).cssRules, names);
      } catch {
        // Ignore restricted grouping rules.
      }
    }
  }
}

function collectStylesheetCustomPropNames(doc: Document): Set<string> {
  const names = new Set<string>();
  for (let i = 0; i < doc.styleSheets.length; i += 1) {
    const sheet = doc.styleSheets[i];
    if (!sheet) continue;
    try {
      collectCssCustomPropNamesFromRules(sheet.cssRules, names);
    } catch {
      // Ignore cross-origin stylesheets whose cssRules are inaccessible.
    }
  }
  return names;
}

function applyPromotedThemeScope(tipHost: HTMLElement, requestedTarget: HTMLElement): void {
  clearPromotedThemeScope(tipHost);
  let themeClassEl: HTMLElement | null = null;
  let dataThemeEl: HTMLElement | null = null;
  const ancestors: HTMLElement[] = [];
  for (
    let el: HTMLElement | null = requestedTarget;
    el && el !== document.body && el !== document.documentElement;
    el = el.parentElement
  ) {
    if (!themeClassEl && PROMOTED_THEME_CLASSES.some((cls) => el!.classList.contains(cls))) {
      themeClassEl = el;
    }
    if (!dataThemeEl && el.hasAttribute('data-theme')) {
      dataThemeEl = el;
    }
    ancestors.push(el);
  }
  ancestors.reverse();

  const addedClasses: string[] = [];
  let prevDataTheme: string | null | undefined;
  const savedCustomProps = new Map<string, [string, string]>();
  const setTrackedProp = (prop: string, value: string, priority = ''): void => {
    if (!savedCustomProps.has(prop)) {
      savedCustomProps.set(prop, [
        tipHost.style.getPropertyValue(prop),
        tipHost.style.getPropertyPriority(prop),
      ]);
    }
    tipHost.style.setProperty(prop, value, priority);
  };

  if (themeClassEl) {
    for (const cls of PROMOTED_THEME_CLASSES) {
      if (themeClassEl.classList.contains(cls) && !tipHost.classList.contains(cls)) {
        tipHost.classList.add(cls);
        addedClasses.push(cls);
      }
    }
  }
  if (dataThemeEl) {
    prevDataTheme = tipHost.getAttribute('data-theme');
    tipHost.setAttribute('data-theme', dataThemeEl.getAttribute('data-theme')!);
  }

  const resolvedCustomProps = new Map<string, { value: string; priority: string }>();
  const inlineSetProps = new Set<string>();
  const stylesheetPropNames = collectStylesheetCustomPropNames(requestedTarget.ownerDocument);

  for (const el of ancestors) {
    if (stylesheetPropNames.size > 0) {
      const computedEl = getComputedStyle(el);
      for (const prop of stylesheetPropNames) {
        const val = computedEl.getPropertyValue(prop).trim();
        if (val !== '') {
          resolvedCustomProps.set(prop, { value: val, priority: '' });
        }
      }
    }
    for (let i = 0; i < el.style.length; i += 1) {
      const prop = el.style[i];
      if (!prop || !prop.startsWith('--')) continue;
      inlineSetProps.add(prop);
      resolvedCustomProps.set(prop, {
        value: el.style.getPropertyValue(prop),
        priority: el.style.getPropertyPriority(prop),
      });
    }
  }

  if (resolvedCustomProps.size > 0) {
    for (const [prop, { value, priority }] of resolvedCustomProps) {
      setTrackedProp(prop, value, priority);
    }
  }

  if (addedClasses.length === 0 && prevDataTheme === undefined && savedCustomProps.size === 0) {
    return;
  }

  promotedThemeRestore.set(tipHost, () => {
    for (const cls of addedClasses) {
      tipHost.classList.remove(cls);
    }
    if (prevDataTheme !== undefined) {
      if (prevDataTheme === null) {
        tipHost.removeAttribute('data-theme');
      } else {
        tipHost.setAttribute('data-theme', prevDataTheme);
      }
    }
    for (const [prop, [oldVal, oldPrio]] of savedCustomProps) {
      if (oldVal === '') {
        tipHost.style.removeProperty(prop);
      } else {
        tipHost.style.setProperty(prop, oldVal, oldPrio);
      }
    }
  });
}

function reparentHostPreservingFocus(host: HTMLElement, target: HTMLElement | null): boolean {
  if (!target || host.parentElement === target) return false;
  const activeEl = host.ownerDocument.activeElement;
  const preserveFocus =
    target.isConnected && activeEl instanceof HTMLElement && host.contains(activeEl)
      ? activeEl
      : null;
  target.appendChild(host);
  if (preserveFocus && host.ownerDocument.activeElement !== preserveFocus) {
    preserveFocus.focus({ preventScroll: true });
  }
  return true;
}

function collectCustomAncestors(
  portalHost: HTMLElement | null,
  targets: Set<HTMLElement>,
  includeSelf = false,
): void {
  for (
    let el = includeSelf ? portalHost : (portalHost?.parentElement ?? null);
    el && el !== document.body && el !== document.documentElement;
    el = el.parentElement
  ) {
    targets.add(el);
  }
}

function applyPortalHostPresentation(
  portalHost: HTMLElement | null,
  zIndex: string | null,
  occluded = false,
): void {
  if (!portalHost) return;
  if (zIndex === null && !occluded) {
    portalHost.style.display = 'contents';
    portalHost.style.removeProperty('position');
    portalHost.style.removeProperty('z-index');
    portalHost.style.removeProperty('visibility');
    portalHost.style.removeProperty('pointer-events');
    managedPortalHosts.delete(portalHost);
    return;
  }
  managedPortalHosts.add(portalHost);
  portalHost.style.display = 'block';
  portalHost.style.position = 'relative';
  if (zIndex !== null) {
    portalHost.style.zIndex = zIndex;
  } else {
    portalHost.style.removeProperty('z-index');
  }
  if (occluded) {
    portalHost.style.visibility = 'hidden';
    portalHost.style.pointerEvents = 'none';
  } else {
    portalHost.style.removeProperty('visibility');
    portalHost.style.removeProperty('pointer-events');
  }
}

function observeCustomHostAncestors(
  targets: Set<HTMLElement>,
  disconnectedTargets: Set<HTMLElement>,
): void {
  if ((targets.size === 0 && disconnectedTargets.size === 0) || typeof document === 'undefined') {
    return;
  }
  const ObserverCtor =
    document.body.ownerDocument.defaultView?.MutationObserver ?? globalThis.MutationObserver;
  if (typeof ObserverCtor !== 'function') return;
  const parentContainers = new Set<HTMLElement>();
  for (const el of targets) {
    if (el.parentElement && el.parentElement !== document.documentElement) {
      parentContainers.add(el.parentElement);
    }
  }

  if (targets.size > 0) {
    const attrObserver = new ObserverCtor(() => {
      syncOverlayStackZIndex();
    });
    for (const el of targets) {
      attrObserver.observe(el, {
        attributes: true,
        attributeFilter: ['style', 'class', 'data-theme'],
      });
    }
    stackingObservers.push(attrObserver);
  }

  if (parentContainers.size > 0 || disconnectedTargets.size > 0) {
    const childObserver = new ObserverCtor((mutations) => {
      const relevant = mutations.some((mutation) => {
        for (const removed of mutation.removedNodes) {
          if (removed instanceof HTMLElement && targets.has(removed)) {
            return true;
          }
        }
        if (disconnectedTargets.size > 0) {
          for (const added of mutation.addedNodes) {
            if (!(added instanceof HTMLElement)) continue;
            for (const target of disconnectedTargets) {
              if (added === target || added.contains(target)) {
                return true;
              }
            }
          }
        }
        return false;
      });
      if (relevant) {
        syncOverlayStackZIndex();
      }
    });
    for (const parent of parentContainers) {
      childObserver.observe(parent, { childList: true });
    }
    if (disconnectedTargets.size > 0 && document.body) {
      childObserver.observe(document.body, { childList: true, subtree: true });
    }
    stackingObservers.push(childObserver);
  }
}

function getRelativeUnoccludedCeiling(
  bgHost: HTMLElement | null,
  exposedHosts: readonly HTMLElement[],
): number {
  if (!bgHost) return 0;
  let ceiling = 0;
  for (const fgHost of exposedHosts) {
    if (bgHost === fgHost || bgHost.contains(fgHost) || fgHost.contains(bgHost)) {
      continue;
    }
    const lca = findLowestCommonAncestor(bgHost, fgHost);
    const fgRel = getOutermostStackingContextUntil(fgHost, lca);
    if (!fgRel.trappedAboveHost) {
      ceiling = Math.max(ceiling, getOutermostStackingContextUntil(bgHost, lca).zOrder);
    }
  }
  return ceiling;
}

function syncOverlayStackZIndex(): void {
  for (const observer of stackingObservers) {
    observer.disconnect();
  }
  stackingObservers.length = 0;

  if (typeof document === 'undefined') return;
  const exposed = getExposedOverlays();
  const exposedIds = new Set(exposed.map((entry) => entry.id));
  const background = activeOverlays.filter((entry) => !exposedIds.has(entry.id));

  for (const host of Array.from(managedPortalHosts)) {
    if (!host.isConnected) {
      managedPortalHosts.delete(host);
    }
  }
  for (const [host, meta] of Array.from(tooltipPortalMap.entries())) {
    if (!host.isConnected && (!meta.requestedTarget || meta.requestedTarget.isConnected)) {
      tooltipPortalMap.delete(host);
    }
  }

  const activeModal = getLastModalOverlay();
  const foregroundTooltipEntries: Array<{
    host: HTMLElement;
    requestedTarget: HTMLElement | null;
  }> = [];
  const backgroundTooltipEntries: Array<{ host: HTMLElement; parentId: symbol | null }> = [];
  for (const [tooltipHost, meta] of tooltipPortalMap) {
    if (meta.parentId !== null && exposedIds.has(meta.parentId)) {
      foregroundTooltipEntries.push({ host: tooltipHost, requestedTarget: meta.requestedTarget });
    } else if (meta.parentId === null && !activeModal) {
      foregroundTooltipEntries.push({ host: tooltipHost, requestedTarget: meta.requestedTarget });
    } else {
      backgroundTooltipEntries.push({ host: tooltipHost, parentId: meta.parentId });
    }
  }

  if (
    background.length === 0 &&
    backgroundTooltipEntries.length === 0 &&
    exposed.length <= 1 &&
    foregroundTooltipEntries.length === 0
  ) {
    for (const host of Array.from(managedPortalHosts)) {
      clearPromotedThemeScope(host);
      applyPortalHostPresentation(host, null, false);
    }
    for (const viewport of document.querySelectorAll<HTMLElement>('[data-slot="toast-viewport"]')) {
      setToastViewportZIndex(viewport, null);
    }
    return;
  }

  const customAncestorsToObserve = new Set<HTMLElement>();
  const disconnectedTargetsToWatch = new Set<HTMLElement>();
  const exposedHosts: HTMLElement[] = [];
  for (let i = 0; i < background.length; i += 1) {
    const portalHost =
      background[i]!.contentEl?.closest<HTMLElement>('[data-uis-portal-host]') ?? null;
    applyPortalHostPresentation(portalHost, String(50 + i), false);
  }
  for (let i = 0; i < exposed.length; i += 1) {
    const portalHost =
      exposed[i]!.contentEl?.closest<HTMLElement>('[data-uis-portal-host]') ?? null;
    if (portalHost) {
      exposedHosts.push(portalHost);
      applyPortalHostPresentation(portalHost, String(50 + background.length + i), false);
      collectCustomAncestors(portalHost, customAncestorsToObserve);
    }
  }

  const defaultContainer = getDefaultPortalContainer() ?? document.body;
  const exposedZOffset = Math.max(1, exposed.length);
  const foregroundTooltipHosts = foregroundTooltipEntries.map((entry) => entry.host);
  const syncForegroundTooltipPlacement = (): boolean => {
    disconnectedTargetsToWatch.clear();
    let changed = false;
    for (const { host: tipHost, requestedTarget } of foregroundTooltipEntries) {
      collectCustomAncestors(requestedTarget, customAncestorsToObserve, true);
      if (requestedTarget && !requestedTarget.isConnected) {
        disconnectedTargetsToWatch.add(requestedTarget);
      }
      const shouldFallback =
        Boolean(requestedTarget) &&
        requestedTarget !== defaultContainer &&
        requestedTarget!.isConnected &&
        wouldExposedCoverTargetContainer(exposedHosts, requestedTarget!);
      if (shouldFallback && requestedTarget) {
        if (reparentHostPreservingFocus(tipHost, defaultContainer)) {
          changed = true;
        }
        applyPromotedThemeScope(tipHost, requestedTarget);
      } else {
        if (reparentHostPreservingFocus(tipHost, requestedTarget ?? defaultContainer)) {
          changed = true;
        }
        clearPromotedThemeScope(tipHost);
      }
      collectCustomAncestors(tipHost, customAncestorsToObserve);
    }
    return changed;
  };

  syncForegroundTooltipPlacement();

  let desiredBaseExposedZ = 50;
  let maxFinalExposedZ = 50;
  for (let pass = 0; pass < 2; pass += 1) {
    const allForegroundHosts = [...exposedHosts, ...foregroundTooltipHosts];
    for (const tipHost of foregroundTooltipHosts) {
      applyPortalHostPresentation(tipHost, String(Math.max(51, maxFinalExposedZ + 1)), false);
    }

    let maxUnoccludedBgCeiling = 0;
    let hasUnoccludedBg = false;
    const bgLayerById = new Map<symbol, { zIndex: string; occluded: boolean }>();
    for (let i = 0; i < background.length; i += 1) {
      const entry = background[i]!;
      const portalHost = entry.contentEl?.closest<HTMLElement>('[data-uis-portal-host]') ?? null;
      const containsExposedOverlay =
        portalHost !== null && exposedHosts.some((fgHost) => portalHost.contains(fgHost));
      const containsAnyForeground =
        containsExposedOverlay ||
        (portalHost !== null && allForegroundHosts.some((fgHost) => portalHost.contains(fgHost)));
      const defaultBgZ = 50 + i;
      const bgZ = String(defaultBgZ);
      applyPortalHostPresentation(portalHost, bgZ, false);
      const occluded =
        !containsAnyForeground &&
        portalHost !== null &&
        allForegroundHosts.some((fgHost) => wouldBackgroundPaintOverForeground(portalHost, fgHost));
      bgLayerById.set(entry.id, { zIndex: bgZ, occluded });
      if (!occluded && !containsExposedOverlay) {
        hasUnoccludedBg = true;
        maxUnoccludedBgCeiling = Math.max(
          maxUnoccludedBgCeiling,
          defaultBgZ,
          getHostCeiling(portalHost),
          getRelativeUnoccludedCeiling(portalHost, exposedHosts),
        );
      } else if (occluded) {
        applyPortalHostPresentation(portalHost, bgZ, true);
      }
      collectCustomAncestors(portalHost, customAncestorsToObserve);
    }

    for (let i = 0; i < backgroundTooltipEntries.length; i += 1) {
      const { host: tipHost, parentId } = backgroundTooltipEntries[i]!;
      const parentBgLayer = parentId !== null ? bgLayerById.get(parentId) : undefined;
      const tipZ = parentBgLayer?.zIndex ?? '50';
      applyPortalHostPresentation(tipHost, tipZ, false);
      const occluded =
        Boolean(parentBgLayer?.occluded) ||
        allForegroundHosts.some((fgHost) => wouldBackgroundPaintOverForeground(tipHost, fgHost));
      if (!occluded) {
        hasUnoccludedBg = true;
        maxUnoccludedBgCeiling = Math.max(
          maxUnoccludedBgCeiling,
          Number.parseInt(tipZ, 10) || 50,
          getHostCeiling(tipHost),
          getRelativeUnoccludedCeiling(tipHost, exposedHosts),
        );
      } else {
        applyPortalHostPresentation(tipHost, tipZ, true);
      }
      collectCustomAncestors(tipHost, customAncestorsToObserve);
    }

    desiredBaseExposedZ = hasUnoccludedBg ? Math.max(50, maxUnoccludedBgCeiling + 1) : 50;
    maxFinalExposedZ = desiredBaseExposedZ + exposedZOffset - 1;
    for (let i = 0; i < exposed.length; i += 1) {
      const portalHost =
        exposed[i]!.contentEl?.closest<HTMLElement>('[data-uis-portal-host]') ?? null;
      const enclosedInBg =
        portalHost !== null &&
        background.some((b) =>
          b.contentEl?.closest('[data-uis-portal-host]')?.contains(portalHost),
        );
      const exposedZ = enclosedInBg
        ? Math.max(51, desiredBaseExposedZ + i)
        : desiredBaseExposedZ + i;
      applyPortalHostPresentation(portalHost, String(exposedZ), false);
      maxFinalExposedZ = Math.max(maxFinalExposedZ, exposedZ, getHostCeiling(portalHost));
    }

    const placementChanged = syncForegroundTooltipPlacement();
    if (!placementChanged) {
      break;
    }
  }

  let requiredTipLayerZ = Math.max(desiredBaseExposedZ + exposedZOffset, maxFinalExposedZ + 1, 51);
  for (const tipHost of foregroundTooltipHosts) {
    if (!tipHost.isConnected) continue;
    for (const exposedHost of exposedHosts) {
      if (tipHost === exposedHost || !exposedHost.isConnected) continue;
      const lca = findLowestCommonAncestor(tipHost, exposedHost);
      const exposedRelZ = getOutermostStackingContextUntil(exposedHost, lca).zOrder;
      requiredTipLayerZ = Math.max(requiredTipLayerZ, exposedRelZ + 1);
    }
  }
  const topLayerZ = String(requiredTipLayerZ);
  for (const tipHost of foregroundTooltipHosts) {
    applyPortalHostPresentation(tipHost, topLayerZ, false);
  }

  for (const viewport of document.querySelectorAll<HTMLElement>('[data-slot="toast-viewport"]')) {
    setToastViewportZIndex(viewport, topLayerZ);
  }
  observeCustomHostAncestors(customAncestorsToObserve, disconnectedTargetsToWatch);
}

/**
 * Registers a mounted tooltip portal host and its enclosing overlay ID so the
 * overlay stack promotes only foreground tooltips above stacked dialogs.
 */
export function registerTooltipPortalHost(
  portalHost: HTMLElement | null | undefined,
  parentOverlayId: symbol | null,
  requestedTarget?: HTMLElement | null,
): void {
  if (!portalHost) return;
  tooltipPortalMap.set(portalHost, {
    parentId: parentOverlayId,
    requestedTarget:
      requestedTarget ?? portalHost.parentElement ?? getDefaultPortalContainer() ?? null,
  });
  syncOverlayStackZIndex();
}

/** Unregisters an unmounted tooltip portal host and restores default presentation. */
export function unregisterTooltipPortalHost(portalHost: HTMLElement | null | undefined): void {
  if (!portalHost) return;
  const meta = tooltipPortalMap.get(portalHost);
  tooltipPortalMap.delete(portalHost);
  clearPromotedThemeScope(portalHost);
  if (meta?.requestedTarget && portalHost.isConnected) {
    reparentHostPreservingFocus(portalHost, meta.requestedTarget);
  }
  applyPortalHostPresentation(portalHost, null, false);
  syncOverlayStackZIndex();
}

function flushPreEffectAriaObserver(): void {
  if (!preEffectAriaObserver) return;
  releaseExternalAriaHidden(preEffectAriaObserver.takeRecords());
  preEffectAriaObserver.disconnect();
  preEffectAriaObserver = null;
}

function getLastFocusTrapModal(): ActiveOverlayEntry | undefined {
  for (let i = activeOverlays.length - 1; i >= 0; i -= 1) {
    if (activeOverlays[i]!.trapsFocus) {
      return activeOverlays[i];
    }
  }
  return undefined;
}

const FOCUSABLE_IN_MODAL_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]:not([contenteditable="false"])',
].join(', ');

function syncModalFocusTrap(): void {
  if (typeof document === 'undefined' || restoringModalFocus) return;
  const activeModal = getLastFocusTrapModal();
  if (!activeModal) {
    if (modalFocusTrapListener) {
      document.removeEventListener('focusin', modalFocusTrapListener);
      modalFocusTrapListener = null;
    }
    lastModalFocusTarget = null;
    return;
  }

  const focusScopeEntries = [activeModal, ...collectOverlayDescendants(activeModal.id)];
  const isInsideScope = (node: Node | null): boolean =>
    Boolean(node && focusScopeEntries.some((entry) => entry.contentEl?.contains(node)));

  const restoreFocusToModal = (): void => {
    restoringModalFocus = true;
    try {
      if (
        lastModalFocusTarget &&
        lastModalFocusTarget.isConnected &&
        isInsideScope(lastModalFocusTarget)
      ) {
        lastModalFocusTarget.focus();
        if (isInsideScope(document.activeElement)) {
          return;
        }
      }
      for (let i = focusScopeEntries.length - 1; i >= 0; i -= 1) {
        const container = focusScopeEntries[i]!.contentEl;
        if (!container || !container.isConnected) continue;
        const candidates = container.querySelectorAll<HTMLElement>(FOCUSABLE_IN_MODAL_SELECTOR);
        for (const candidate of candidates) {
          if (candidate.getAttribute('aria-disabled') === 'true') continue;
          candidate.focus();
          if (isInsideScope(document.activeElement)) {
            lastModalFocusTarget =
              document.activeElement instanceof HTMLElement ? document.activeElement : candidate;
            return;
          }
        }
        container.focus();
        if (isInsideScope(document.activeElement)) {
          return;
        }
      }
    } finally {
      restoringModalFocus = false;
    }
  };

  const active = document.activeElement;
  if (active instanceof HTMLElement && isInsideScope(active)) {
    lastModalFocusTarget = active;
  } else if (
    activeModal.contentEl?.isConnected &&
    !(active instanceof HTMLElement && active.closest('[data-slot="toast"]'))
  ) {
    restoreFocusToModal();
  }

  if (!modalFocusTrapListener) {
    modalFocusTrapListener = (event: FocusEvent) => {
      if (restoringModalFocus) return;
      const currentModal = getLastFocusTrapModal();
      if (!currentModal) return;
      const target = event.target;
      if (!(target instanceof Node)) return;
      const currentEntries = [currentModal, ...collectOverlayDescendants(currentModal.id)];
      if (currentEntries.some((entry) => entry.contentEl?.contains(target))) {
        if (target instanceof HTMLElement) {
          lastModalFocusTarget = target;
        }
        return;
      }
      if (target instanceof HTMLElement && target.closest('[data-slot="toast"]')) return;
      syncModalFocusTrap();
    };
    document.addEventListener('focusin', modalFocusTrapListener);
  }
}

function notifyOverlayVisibility(): void {
  syncOverlayStackZIndex();
  for (const listener of Array.from(visibilitySubscribers)) {
    listener();
  }
}

function getLastActiveModal(): { id: symbol; ancestorIds: readonly symbol[] } | undefined {
  const lastRoot = activeModalRoots[activeModalRoots.length - 1];
  if (lastRoot) {
    return lastRoot;
  }
  const entry = getLastModalOverlay();
  if (!entry) return undefined;
  const ancestors: symbol[] = [entry.id];
  const byId = new Map(activeOverlays.map((item) => [item.id, item]));
  let cursor: ActiveOverlayEntry | undefined = entry;
  const seen = new Set<symbol>([entry.id]);
  while (cursor?.parentId && !seen.has(cursor.parentId)) {
    seen.add(cursor.parentId);
    ancestors.push(cursor.parentId);
    cursor = byId.get(cursor.parentId);
  }
  return { id: entry.id, ancestorIds: ancestors };
}

const RECOGNIZED_ARIA_ROLES: ReadonlySet<string> = new Set([
  'alert',
  'alertdialog',
  'application',
  'article',
  'banner',
  'blockquote',
  'button',
  'caption',
  'cell',
  'checkbox',
  'code',
  'columnheader',
  'combobox',
  'comment',
  'complementary',
  'contentinfo',
  'definition',
  'deletion',
  'dialog',
  'directory',
  'document',
  'emphasis',
  'feed',
  'figure',
  'form',
  'generic',
  'graphics-document',
  'graphics-object',
  'graphics-symbol',
  'grid',
  'gridcell',
  'group',
  'heading',
  'image',
  'img',
  'insertion',
  'link',
  'list',
  'listbox',
  'listitem',
  'log',
  'main',
  'mark',
  'marquee',
  'math',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'meter',
  'navigation',
  'none',
  'note',
  'option',
  'paragraph',
  'presentation',
  'progressbar',
  'radio',
  'radiogroup',
  'region',
  'row',
  'rowgroup',
  'rowheader',
  'scrollbar',
  'search',
  'searchbox',
  'separator',
  'slider',
  'spinbutton',
  'status',
  'strong',
  'subscript',
  'suggestion',
  'superscript',
  'switch',
  'tab',
  'table',
  'tablist',
  'tabpanel',
  'term',
  'textbox',
  'time',
  'timer',
  'toolbar',
  'tooltip',
  'tree',
  'treegrid',
  'treeitem',
]);
const INTERACTIVE_NATIVE_SELECTOR =
  'button, a, input, select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable="false"])';
const INTERACTIVE_ARIA_ROLES: ReadonlySet<string> = new Set([
  'button',
  'link',
  'textbox',
  'searchbox',
  'combobox',
  'listbox',
  'option',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'spinbutton',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'tab',
  'treeitem',
  'gridcell',
]);

function getPrimaryAriaRole(el: Element): string | null {
  const roleAttr = el.getAttribute('role');
  if (!roleAttr) return null;
  for (const token of roleAttr.trim().toLowerCase().split(/\s+/)) {
    if (RECOGNIZED_ARIA_ROLES.has(token)) {
      return token;
    }
  }
  return null;
}

function isLiveRegionEl(el: Element): boolean {
  if (el.hasAttribute('aria-live')) return true;
  const role = getPrimaryAriaRole(el);
  return role === 'status' || role === 'alert';
}

function hasLiveRegionDescendant(el: Element): boolean {
  if (isLiveRegionEl(el)) return true;
  for (const candidate of el.querySelectorAll('[aria-live], [role]')) {
    if (isLiveRegionEl(candidate)) return true;
  }
  return false;
}

function isInteractiveControl(el: Element): boolean {
  if (el.matches(INTERACTIVE_NATIVE_SELECTOR)) return true;
  const role = getPrimaryAriaRole(el);
  return role !== null && INTERACTIVE_ARIA_ROLES.has(role);
}

function isInteractiveControlSubtree(el: Element): boolean {
  if (isInteractiveControl(el)) return true;
  if (el.querySelector(INTERACTIVE_NATIVE_SELECTOR) !== null) return true;
  for (const candidate of el.querySelectorAll('[role]')) {
    const role = getPrimaryAriaRole(candidate);
    if (role !== null && INTERACTIVE_ARIA_ROLES.has(role)) {
      return true;
    }
  }
  return false;
}

function recordAppOwnedAriaHidden(el: Element): void {
  if (
    !managedHiddenEls.has(el) &&
    !managedRevealedEls.has(el) &&
    el.getAttribute('aria-hidden') === 'true' &&
    el.getAttribute('data-uis-hidden') !== 'true' &&
    el.getAttribute('data-aria-hidden') !== 'true'
  ) {
    appOwnedAriaHiddenEls.add(el);
  }
}

function snapshotAppOwnedAriaHidden(): void {
  if (typeof document === 'undefined' || !document.body) return;
  if (preEffectAriaObserver) {
    releaseExternalAriaHidden(preEffectAriaObserver.takeRecords());
  }
  for (const el of document.body.querySelectorAll(
    '[aria-hidden="true"]:not([data-uis-hidden]):not([data-aria-hidden])',
  )) {
    if (!managedRevealedEls.has(el)) {
      appOwnedAriaHiddenEls.add(el);
    }
  }
  if (!preEffectAriaObserver) {
    const ObserverCtor =
      document.body.ownerDocument.defaultView?.MutationObserver ?? globalThis.MutationObserver;
    if (typeof ObserverCtor === 'function') {
      preEffectAriaObserver = new ObserverCtor((mutations) => {
        releaseExternalAriaHidden(mutations);
      });
      preEffectAriaObserver.observe(document.body, {
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-hidden', 'data-aria-hidden'],
        attributeOldValue: true,
      });
    }
  }
}

function maskElement(el: Element): void {
  if (el.localName === 'script' || el.localName === 'style') return;
  if (el.getAttribute('aria-hidden') !== 'true') {
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-uis-hidden', 'true');
    managedHiddenEls.add(el);
  }
}

function maskNonLiveDescendants(
  el: Element,
  insideLiveRegion: boolean,
  revealedChain: Set<Element>,
): void {
  for (const child of Array.from(el.children)) {
    if (revealedChain.has(child)) continue;
    if (child.localName === 'script' || child.localName === 'style') continue;
    recordAppOwnedAriaHidden(child);
    if (isInteractiveControl(child)) {
      maskElement(child);
      continue;
    }
    const childIsLive = isLiveRegionEl(child);
    const childHasLive = hasLiveRegionDescendant(child);
    if (childHasLive) {
      if (
        !appOwnedAriaHiddenEls.has(child) &&
        child.getAttribute('aria-hidden') === 'true' &&
        child.getAttribute('data-aria-hidden') === 'true'
      ) {
        child.removeAttribute('aria-hidden');
        child.setAttribute('data-uis-revealed', 'true');
        managedRevealedEls.add(child);
      }
      maskNonLiveDescendants(child, insideLiveRegion || childIsLive, revealedChain);
    } else if (insideLiveRegion && isInteractiveControlSubtree(child)) {
      maskNonLiveDescendants(child, true, revealedChain);
    } else if (!insideLiveRegion || isInteractiveControlSubtree(child)) {
      maskElement(child);
    }
  }
}

function maskBackgroundSubtree(el: Element, revealedChain: Set<Element>): void {
  if (revealedChain.has(el)) return;
  if (el.localName === 'script' || el.localName === 'style') return;
  recordAppOwnedAriaHidden(el);
  if (!isInteractiveControl(el) && hasLiveRegionDescendant(el)) {
    if (
      !appOwnedAriaHiddenEls.has(el) &&
      el.getAttribute('aria-hidden') === 'true' &&
      el.getAttribute('data-aria-hidden') === 'true'
    ) {
      el.removeAttribute('aria-hidden');
      el.setAttribute('data-uis-revealed', 'true');
      managedRevealedEls.add(el);
    }
    maskNonLiveDescendants(el, isLiveRegionEl(el), revealedChain);
  } else {
    maskElement(el);
  }
}

function releaseExternalAriaHidden(mutations: MutationRecord[]): boolean {
  let changed = false;
  const touched = new Set<Element>();
  const byTarget = new Map<Element, MutationRecord[]>();

  for (const mutation of mutations) {
    if (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0) {
      changed = true;
    }
    if (mutation.type === 'attributes' && mutation.target instanceof Element) {
      const attr = mutation.attributeName;
      if (
        attr === 'aria-hidden' ||
        attr === 'role' ||
        attr === 'tabindex' ||
        attr === 'aria-live' ||
        attr === 'contenteditable'
      ) {
        changed = true;
      }
      if (attr === 'aria-hidden' || attr === 'data-aria-hidden') {
        touched.add(mutation.target);
        let list = byTarget.get(mutation.target);
        if (!list) {
          list = [];
          byTarget.set(mutation.target, list);
        }
        list.push(mutation);
      }
    }
  }

  for (const el of touched) {
    const list = byTarget.get(el)!;
    const ariaRecords = list.filter((m) => m.attributeName === 'aria-hidden');
    if (ariaRecords.length === 0) continue;

    const liveAria = el.getAttribute('aria-hidden');
    const liveDataAria = el.getAttribute('data-aria-hidden');
    let appOwned = appOwnedAriaHiddenEls.has(el);

    for (let i = 0; i < ariaRecords.length; i += 1) {
      const rec = ariaRecords[i]!;
      const nextAria = i + 1 < ariaRecords.length ? ariaRecords[i + 1]!.oldValue : liveAria;
      const recIdx = list.indexOf(rec);
      const prevAll = recIdx > 0 ? list[recIdx - 1] : undefined;
      const nextAll = list[recIdx + 1];
      if (nextAria === 'true') {
        const isRadixHidePair =
          rec.oldValue === null &&
          liveDataAria === 'true' &&
          ((prevAll?.attributeName === 'data-aria-hidden' && prevAll.oldValue === null) ||
            (nextAll?.attributeName === 'data-aria-hidden' && nextAll.oldValue === null));
        if (!isRadixHidePair) {
          appOwned = true;
        }
      } else if (nextAria === 'false') {
        appOwned = false;
      } else if (rec.oldValue === 'true' && nextAria === null) {
        const isRadixCleanupPair =
          liveDataAria !== 'true' &&
          ((prevAll?.attributeName === 'data-aria-hidden' && prevAll.oldValue === 'true') ||
            (nextAll?.attributeName === 'data-aria-hidden' && nextAll.oldValue === 'true'));
        if (!isRadixCleanupPair) {
          appOwned = false;
        }
      }
    }

    if (appOwned) {
      el.removeAttribute('data-uis-hidden');
      managedHiddenEls.delete(el);
      appOwnedAriaHiddenEls.add(el);
    } else {
      appOwnedAriaHiddenEls.delete(el);
    }
  }
  return changed;
}

function collectOverlayDescendants(rootId: symbol): ActiveOverlayEntry[] {
  const subtreeIds = new Set<symbol>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const item of activeOverlays) {
      if (!subtreeIds.has(item.id) && item.parentId !== null && subtreeIds.has(item.parentId)) {
        subtreeIds.add(item.id);
        added = true;
      }
    }
  }
  return activeOverlays.filter((item) => item.id !== rootId && subtreeIds.has(item.id));
}

function getLastModalOverlay(): ActiveOverlayEntry | undefined {
  for (let i = activeOverlays.length - 1; i >= 0; i -= 1) {
    if (activeOverlays[i]!.isModal) {
      return activeOverlays[i];
    }
  }
  return undefined;
}

function getExposedOverlays(): ActiveOverlayEntry[] {
  const topmost = activeOverlays[activeOverlays.length - 1];
  if (!topmost) return [];

  const lastModal = getLastModalOverlay();
  if (lastModal) {
    return [lastModal, ...collectOverlayDescendants(lastModal.id)];
  }

  const byId = new Map(activeOverlays.map((entry) => [entry.id, entry]));
  let rootId = topmost.id;
  let cursor: ActiveOverlayEntry | undefined = topmost;
  const visited = new Set<symbol>([rootId]);
  while (cursor?.parentId !== null && cursor?.parentId !== undefined) {
    if (visited.has(cursor.parentId)) break;
    const parent = byId.get(cursor.parentId);
    if (!parent) break;
    visited.add(parent.id);
    rootId = parent.id;
    cursor = parent;
  }

  const rootEntry = byId.get(rootId);
  return [...(rootEntry ? [rootEntry] : []), ...collectOverlayDescendants(rootId)];
}

function syncOverlayAriaVisibility(): void {
  flushPreEffectAriaObserver();
  for (const observer of managedHostObservers) {
    releaseExternalAriaHidden(observer.takeRecords());
    observer.disconnect();
  }
  managedHostObservers.length = 0;
  syncOverlayStackZIndex();

  for (const el of managedHiddenEls) {
    if (el.getAttribute('data-uis-hidden') === 'true') {
      el.removeAttribute('aria-hidden');
      el.removeAttribute('data-uis-hidden');
    }
  }
  managedHiddenEls.clear();

  for (const el of managedRevealedEls) {
    el.removeAttribute('data-uis-revealed');
    if (el.getAttribute('data-aria-hidden') === 'true') {
      el.setAttribute('aria-hidden', 'true');
    }
  }
  managedRevealedEls.clear();

  if (typeof document === 'undefined') return;
  const exposedEntries = getExposedOverlays();
  const activeModal = getLastModalOverlay();
  if (!activeModal) {
    for (const el of Array.from(appOwnedAriaHiddenEls)) {
      if (el.getAttribute('aria-hidden') !== 'true') {
        el.setAttribute('aria-hidden', 'true');
      }
      if (el.getAttribute('data-aria-hidden') === 'true') {
        // Radix <Presence> still holds a pending hideOthers cleanup; restore after it removes it.
        const ObserverCtor =
          el.ownerDocument.defaultView?.MutationObserver ?? globalThis.MutationObserver;
        if (typeof ObserverCtor === 'function') {
          const pendingCleanupObserver = new ObserverCtor((mutations) => {
            releaseExternalAriaHidden(mutations);
            if (el.getAttribute('data-aria-hidden') !== 'true') {
              if (appOwnedAriaHiddenEls.has(el) && el.getAttribute('aria-hidden') !== 'true') {
                el.setAttribute('aria-hidden', 'true');
              }
              appOwnedAriaHiddenEls.delete(el);
              pendingCleanupObserver.disconnect();
            }
          });
          pendingCleanupObserver.observe(el, {
            attributes: true,
            attributeFilter: ['aria-hidden', 'data-aria-hidden'],
            attributeOldValue: true,
          });
          managedHostObservers.push(pendingCleanupObserver);
          continue;
        }
      }
      appOwnedAriaHiddenEls.delete(el);
    }
  }
  if (exposedEntries.length === 0) {
    return;
  }

  for (const el of appOwnedAriaHiddenEls) {
    if (el.getAttribute('aria-hidden') !== 'true') {
      el.setAttribute('aria-hidden', 'true');
    }
  }

  const revealedChain = new Set<Element>();
  const rootsToHideSiblingsUnder = new Set<Element>();
  const leafContentEls = new Set<Element>();

  for (const entry of exposedEntries) {
    const target = entry.contentEl;
    if (!target || !target.isConnected) continue;
    leafContentEls.add(target);

    let highestHiddenAncestor: Element | null = null;
    let bodyChildAncestor: Element | null = null;
    for (
      let el: Element | null = target;
      el && el !== document.body && el !== document.documentElement;
      el = el.parentElement
    ) {
      revealedChain.add(el);
      if (el.parentElement === document.body) {
        bodyChildAncestor = el;
      }
      if (
        el.getAttribute('aria-hidden') === 'true' &&
        el.getAttribute('data-aria-hidden') === 'true'
      ) {
        el.removeAttribute('aria-hidden');
        el.setAttribute('data-uis-revealed', 'true');
        managedRevealedEls.add(el);
        if (el !== target) {
          highestHiddenAncestor = el;
        }
      }
    }
    if (highestHiddenAncestor) {
      rootsToHideSiblingsUnder.add(highestHiddenAncestor);
    } else if (
      activeModal &&
      bodyChildAncestor &&
      bodyChildAncestor !== target &&
      !bodyChildAncestor.hasAttribute('data-radix-portal')
    ) {
      // Also mask siblings inside late-mounted shared hosts appended after modal open.
      rootsToHideSiblingsUnder.add(bodyChildAncestor);
    }
  }

  // Re-hide non-overlay siblings inside revealed shared portal hosts so background
  // controls inside the host remain inaccessible while the modal is active.
  for (const host of rootsToHideSiblingsUnder) {
    for (const el of revealedChain) {
      if (el !== host && !host.contains(el)) continue;
      if (leafContentEls.has(el)) continue;
      for (const child of Array.from(el.children)) {
        maskBackgroundSubtree(child, revealedChain);
      }
    }
    const ObserverCtor =
      host.ownerDocument.defaultView?.MutationObserver ?? globalThis.MutationObserver;
    if (typeof ObserverCtor === 'function') {
      const observer = new ObserverCtor((mutations) => {
        if (releaseExternalAriaHidden(mutations)) {
          syncOverlayAriaVisibility();
        }
      });
      observer.observe(host, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          'aria-hidden',
          'data-aria-hidden',
          'role',
          'tabindex',
          'aria-live',
          'contenteditable',
        ],
        attributeOldValue: true,
      });
      managedHostObservers.push(observer);
    }
  }

  if (activeModal) {
    const ObserverCtor =
      document.body.ownerDocument.defaultView?.MutationObserver ?? globalThis.MutationObserver;
    const bodyChildObserver =
      typeof ObserverCtor === 'function'
        ? new ObserverCtor((mutations) => {
            if (releaseExternalAriaHidden(mutations)) {
              syncOverlayAriaVisibility();
            }
          })
        : null;

    for (const child of Array.from(document.body.children)) {
      if (revealedChain.has(child)) continue;
      if (child.localName === 'script' || child.localName === 'style') continue;
      maskBackgroundSubtree(child, revealedChain);
      bodyChildObserver?.observe(child, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          'aria-hidden',
          'data-aria-hidden',
          'role',
          'tabindex',
          'aria-live',
          'contenteditable',
        ],
        attributeOldValue: true,
      });
    }
    if (bodyChildObserver) {
      managedHostObservers.push(bodyChildObserver);
    }
    if (typeof ObserverCtor === 'function') {
      const bodyObserver = new ObserverCtor((mutations) => {
        if (
          mutations.some(
            (mutation) => mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0,
          )
        ) {
          syncOverlayAriaVisibility();
        }
      });
      bodyObserver.observe(document.body, { childList: true });
      managedHostObservers.push(bodyObserver);
    }
  }
}

interface OverlayControlValue {
  open: boolean;
  close: () => void;
  overlayId: symbol;
  parentId: symbol | null;
  ancestorIds: readonly symbol[];
  isModal: boolean;
  trapsFocus: boolean;
}

const OverlayParentContext = createContext<symbol | null>(null);
const OverlayParentChainContext = createContext<readonly symbol[]>([]);
const OverlayCloseContext = createContext<OverlayControlValue | null>(null);

/** Provider binding descendants to an enclosing overlay's registration ID and ancestor chain. */
export function OverlayParentProvider({
  value,
  children,
}: {
  value: symbol | null;
  children?: ReactNode;
}): ReactElement {
  const parentChain = useContext(OverlayParentChainContext);
  const nextChain = useMemo(
    () => (value ? [...parentChain, value] : parentChain),
    [parentChain, value],
  );
  return createElement(
    OverlayParentChainContext.Provider,
    { value: nextChain },
    createElement(OverlayParentContext.Provider, { value }, children),
  );
}

/** Reads the enclosing overlay's registration ID, or `null` at top level. */
export function useOverlayParentId(): symbol | null {
  return useContext(OverlayParentContext);
}

/** Provider exposing the enclosing overlay root's open state, close callback, and tree linkage. */
export function OverlayCloseProvider({
  value,
  children,
}: {
  value: { open: boolean; close: () => void; isModal?: boolean; trapsFocus?: boolean };
  children: ReactNode;
}): ReactElement {
  const parentId = useContext(OverlayParentContext);
  const parentChain = useContext(OverlayParentChainContext);
  const [overlayId] = useState(() => Symbol('overlay'));
  const isModal = value.isModal ?? false;
  const trapsFocus = value.trapsFocus ?? false;
  const ancestorIds = useMemo(() => [...parentChain, overlayId], [parentChain, overlayId]);
  const contextValue = useMemo<OverlayControlValue>(
    () => ({
      open: value.open,
      close: value.close,
      overlayId,
      parentId,
      ancestorIds,
      isModal,
      trapsFocus,
    }),
    [value.open, value.close, overlayId, parentId, ancestorIds, isModal, trapsFocus],
  );

  useLayoutEffect(() => {
    if (!value.open || !isModal) return;
    if (!getLastModalOverlay()) {
      snapshotAppOwnedAriaHidden();
    }
    const entry = { id: overlayId, ancestorIds };
    // Insert ancestor modals below any already-mounted descendant modals so
    // the deepest active modal stays topmost regardless of commit order.
    const firstDescendantIdx = activeModalRoots.findIndex((item) =>
      item.ancestorIds.includes(overlayId),
    );
    if (firstDescendantIdx === -1) {
      activeModalRoots.push(entry);
    } else {
      activeModalRoots.splice(firstDescendantIdx, 0, entry);
    }
    notifyOverlayVisibility();

    return () => {
      const idx = activeModalRoots.findIndex((item) => item.id === overlayId);
      if (idx !== -1) {
        activeModalRoots.splice(idx, 1);
      }
      if (activeModalRoots.length === 0 && !getLastModalOverlay()) {
        flushPreEffectAriaObserver();
        syncOverlayAriaVisibility();
      }
      notifyOverlayVisibility();
    };
  }, [value.open, isModal, overlayId, ancestorIds]);

  return createElement(
    OverlayCloseContext.Provider,
    { value: contextValue },
    createElement(OverlayParentProvider, { value: overlayId }, children),
  );
}

/**
 * Places wrapper chrome inside a caller's `asChild` element so Radix `Slot`
 * still receives one element while keeping icons, indicators, grips, and close controls.
 */
export function injectSlotChildren(
  children: ReactNode,
  before?: ReactNode,
  after?: ReactNode,
): ReactNode {
  if (!isValidElement<{ children?: ReactNode }>(children)) {
    return children;
  }
  return cloneElement(children, undefined, before ?? null, children.props.children, after ?? null);
}

/** Reads the enclosing overlay root's open state, close callback, and tree linkage. */
export function useOverlayClose(): OverlayControlValue | null {
  return useContext(OverlayCloseContext);
}

/**
 * Resolves the default portal container synchronously (`document.body` in the
 * browser) so concurrent default-portaled and custom-portaled overlays mount in
 * the same React commit.
 */
export function getDefaultPortalContainer(): HTMLElement | undefined {
  return typeof document !== 'undefined' ? document.body : undefined;
}

function PortalHostBridge({
  host,
  target,
  active,
}: {
  host: HTMLDivElement | null;
  target: HTMLElement | undefined;
  active: boolean;
}): null {
  useLayoutEffect(() => {
    if (!host || !target || !active) {
      host?.remove();
      return;
    }
    const activeEl = host.ownerDocument.activeElement;
    const preserveFocus =
      activeEl instanceof HTMLElement && host.contains(activeEl) ? activeEl : null;
    if (host.parentElement !== target) {
      target.appendChild(host);
    }
    if (preserveFocus && host.ownerDocument.activeElement !== preserveFocus) {
      preserveFocus.focus({ preventScroll: true });
    }
  }, [host, target, active]);

  useLayoutEffect(() => {
    return () => {
      host?.remove();
    };
  }, [host]);

  return null;
}

/**
 * Provides a persistent portal host attached inside `targetContainer` (or
 * `document.body`) so changing `portalContainer` reparents the DOM host without
 * remounting portaled children, inputs, or nested overlays.
 */
export function useStablePortalHost(
  targetContainer?: HTMLElement | null,
  active = true,
): {
  host: HTMLElement | undefined;
  bridge: ReactElement | null;
} {
  const resolvedTarget = targetContainer ?? getDefaultPortalContainer();
  const [host] = useState<HTMLDivElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const el = document.createElement('div');
    el.setAttribute('data-uis-portal-host', 'true');
    el.style.display = 'contents';
    return el;
  });

  const bridge = host
    ? createElement(PortalHostBridge, { host, target: resolvedTarget, active })
    : null;

  return { host: host ?? resolvedTarget, bridge };
}

/**
 * Tracks a portaled overlay node via callback ref while ignoring transient
 * detach/reattach pairs inside the same React commit so React 19 callback ref
 * cleanups never trigger re-render loops.
 */
export function useOverlayContentRef<T extends HTMLElement = HTMLDivElement>(): [
  T | null,
  RefCallback<T>,
] {
  const [contentEl, setContentEl] = useState<T | null>(null);
  const liveElRef = useRef<T | null>(null);
  const settledElRef = useRef<T | null>(null);
  const mountedRef = useRef(true);

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (liveElRef.current !== settledElRef.current) {
      settledElRef.current = liveElRef.current;
      setContentEl(liveElRef.current);
    }
  });

  const scheduleDetachCheck = useCallback(() => {
    queueMicrotask(() => {
      if (mountedRef.current && liveElRef.current !== settledElRef.current) {
        settledElRef.current = liveElRef.current;
        setContentEl(liveElRef.current);
      }
    });
  }, []);

  const attachRef = useCallback<RefCallback<T>>(
    (node) => {
      liveElRef.current = node;
      if (node !== null) {
        if (settledElRef.current !== node) {
          settledElRef.current = node;
          setContentEl(node);
        }
        return () => {
          liveElRef.current = null;
          scheduleDetachCheck();
        };
      }
      scheduleDetachCheck();
      return undefined;
    },
    [scheduleDetachCheck],
  );

  return [contentEl, attachRef];
}

/**
 * Merges an optional forwarded ref with an internal callback ref, preserving
 * React 19 ref cleanup functions without calling the forwarded ref with `null`
 * when a cleanup function was returned.
 */
export function useMergedRef<T>(
  forwardedRef: ForwardedRef<T>,
  localRef: RefCallback<T>,
): RefCallback<T> {
  const localRefRef = useRef(localRef);
  localRefRef.current = localRef;

  const latestForwardedRef = useRef<ForwardedRef<T>>(forwardedRef);
  latestForwardedRef.current = forwardedRef;

  const attachedForwardedRef = useRef<ForwardedRef<T>>(null);
  const activeNodeRef = useRef<T | null>(null);
  const localCleanupRef = useRef<(() => void) | void>(undefined);
  const forwardedCleanupRef = useRef<(() => void) | void>(undefined);

  const detachForwarded = useCallback((prevRef: ForwardedRef<T>) => {
    const cleanup = forwardedCleanupRef.current;
    forwardedCleanupRef.current = undefined;
    if (typeof cleanup === 'function') {
      cleanup();
    } else if (typeof prevRef === 'function') {
      prevRef(null);
    } else if (prevRef) {
      prevRef.current = null;
    }
  }, []);

  const attachForwarded = useCallback((nextRef: ForwardedRef<T>, node: T) => {
    attachedForwardedRef.current = nextRef;
    if (typeof nextRef === 'function') {
      forwardedCleanupRef.current = nextRef(node);
    } else if (nextRef) {
      nextRef.current = node;
      forwardedCleanupRef.current = undefined;
    }
  }, []);

  useLayoutEffect(() => {
    const node = activeNodeRef.current;
    if (node !== null && attachedForwardedRef.current !== forwardedRef) {
      detachForwarded(attachedForwardedRef.current);
      attachForwarded(forwardedRef, node);
    }
  }, [forwardedRef, attachForwarded, detachForwarded]);

  return useCallback(
    (node: T | null) => {
      if (node === null) {
        activeNodeRef.current = null;
        localCleanupRef.current = undefined;
        const prevAttached = attachedForwardedRef.current;
        attachedForwardedRef.current = null;
        localRefRef.current(null);
        detachForwarded(prevAttached);
        return undefined;
      }
      activeNodeRef.current = node;
      localCleanupRef.current = localRefRef.current(node);
      attachForwarded(latestForwardedRef.current, node);
      return () => {
        activeNodeRef.current = null;
        const localCleanup = localCleanupRef.current;
        localCleanupRef.current = undefined;
        if (typeof localCleanup === 'function') {
          localCleanup();
        } else {
          localRefRef.current(null);
        }
        const prevAttached = attachedForwardedRef.current;
        attachedForwardedRef.current = null;
        detachForwarded(prevAttached);
      };
    },
    [attachForwarded, detachForwarded],
  );
}

/**
 * Shared controlled/uncontrolled open-state bridge allowing UIS overlay roots to
 * expose a `close()` callback without changing Radix `Root` semantics.
 */
export function useControllableOpen(
  open: boolean | undefined,
  defaultOpen: boolean | undefined,
  onOpenChange: ((open: boolean) => void) | undefined,
) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(Boolean(defaultOpen));
  const isControlled = open !== undefined;
  const resolvedOpen = isControlled ? open : uncontrolledOpen;
  const onOpenChangeRef = useRef(onOpenChange);
  useLayoutEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  });

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChangeRef.current?.(next);
    },
    [isControlled],
  );

  const close = useCallback(() => {
    handleOpenChange(false);
  }, [handleOpenChange]);

  return { resolvedOpen, handleOpenChange, close };
}

/**
 * Registers an active modal, drawer, menu, or popover in mounted `DismissableLayer`
 * order (keeping nested child overlays above their parent) and ensures nested
 * portal containers remain exposed to assistive technology when an enclosing
 * modal dialog hides siblings via `aria-hidden`.
 */
export function useRegisterOverlayEscape(
  onEscape: (event: KeyboardEvent) => void,
  enabled?: boolean,
  contentEl?: HTMLElement | null,
  portalContainer?: HTMLElement | null,
  explicitIdentity?: {
    id: symbol;
    parentId: symbol | null;
    isModal?: boolean;
    trapsFocus?: boolean;
  },
): void {
  const overlay = useOverlayClose();
  const contextParentId = useContext(OverlayParentContext);
  const [fallbackId] = useState(() => Symbol('overlay-fallback'));
  const id = explicitIdentity?.id ?? overlay?.overlayId ?? fallbackId;
  const parentId =
    explicitIdentity !== undefined
      ? explicitIdentity.parentId
      : overlay
        ? overlay.parentId
        : contextParentId;
  const isModal = explicitIdentity?.isModal ?? overlay?.isModal ?? false;
  const trapsFocus = explicitIdentity?.trapsFocus ?? overlay?.trapsFocus ?? false;
  const isEnabled = enabled ?? overlay?.open ?? true;
  const resolvedPortalKey = portalContainer ?? getDefaultPortalContainer() ?? null;
  const onEscapeRef = useRef(onEscape);
  useLayoutEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useLayoutEffect(() => {
    if (!isEnabled || !contentEl) return;

    if (isModal && !getLastModalOverlay()) {
      snapshotAppOwnedAriaHidden();
    }

    const entry: ActiveOverlayEntry = {
      id,
      parentId,
      contentEl,
      isModal,
      trapsFocus,
      onEscape: (event) => onEscapeRef.current(event),
    };
    const descendants = collectOverlayDescendants(id);
    if (descendants.length > 0) {
      const descendantIds = new Set(descendants.map((item) => item.id));
      for (let i = activeOverlays.length - 1; i >= 0; i -= 1) {
        if (descendantIds.has(activeOverlays[i]!.id)) {
          activeOverlays.splice(i, 1);
        }
      }
      activeOverlays.push(entry, ...descendants);
    } else {
      activeOverlays.push(entry);
    }
    notifyOverlayVisibility();

    return () => {
      const index = activeOverlays.findIndex((item) => item.id === id);
      if (index !== -1) {
        const [removed] = activeOverlays.splice(index, 1);
        if (removed?.contentEl) {
          applyPortalHostPresentation(
            removed.contentEl.closest<HTMLElement>('[data-uis-portal-host]'),
            null,
            false,
          );
        }
      }
      if (activeModalRoots.length === 0 && !getLastModalOverlay()) {
        flushPreEffectAriaObserver();
        syncOverlayAriaVisibility();
      }
      notifyOverlayVisibility();
    };
  }, [id, parentId, isModal, trapsFocus, isEnabled, contentEl]);

  useEffect(() => {
    if (!isEnabled || !contentEl) return;
    syncOverlayAriaVisibility();
    syncModalFocusTrap();
    return () => {
      syncOverlayAriaVisibility();
      syncModalFocusTrap();
    };
  }, [id, parentId, isModal, trapsFocus, isEnabled, contentEl, resolvedPortalKey]);
}

/**
 * Forwards native `Escape` from an enclosing overlay to its topmost open
 * descendant overlay when one exists (for example, an open `Popover` inside a
 * `ResponsiveDialog`). Returns `true` when delegated.
 */
export function delegateEscapeToDescendant(
  overlayId: symbol | undefined,
  event: KeyboardEvent,
): boolean {
  if (!overlayId) return false;
  const descendants = collectOverlayDescendants(overlayId);
  const top = descendants[descendants.length - 1];
  if (!top) return false;
  top.onEscape(event);
  return true;
}

/**
 * Returns `true` when focus is already inside an open descendant overlay so an
 * enclosing modal mounting in the same commit does not steal initial focus.
 */
export function hasFocusedDescendantOverlay(overlayId: symbol | undefined): boolean {
  if (!overlayId || typeof document === 'undefined') return false;
  const active = document.activeElement;
  if (!(active instanceof Node)) return false;
  return collectOverlayDescendants(overlayId).some(
    (entry) => entry.contentEl !== null && entry.contentEl.contains(active),
  );
}

/**
 * Returns `true` when at least one descendant overlay is currently open inside
 * `overlayId`.
 */
export function hasDescendantOverlay(overlayId: symbol | undefined): boolean {
  if (!overlayId) return false;
  return collectOverlayDescendants(overlayId).length > 0;
}

/**
 * Returns `true` when an active modal overlay exists outside `ancestorIds` so a
 * concurrent non-modal sibling overlay does not pull focus out of the active modal.
 */
export function isHiddenBehindActiveModal(
  overlayId: symbol | undefined,
  ancestorIds: readonly symbol[] | undefined,
): boolean {
  const lastModal = getLastActiveModal();
  if (!lastModal) return false;
  if (ancestorIds?.includes(lastModal.id)) return false;
  if (overlayId && lastModal.ancestorIds.includes(overlayId)) return false;
  return true;
}

/**
 * Reactively reports whether a modal overlay is currently open so non-modal
 * global controls (such as Toast F8 shortcut labels) stay accurate.
 */
export function useHasActiveModal(): boolean {
  const [hasModal, setHasModal] = useState(() => Boolean(getLastModalOverlay()));

  useLayoutEffect(() => {
    const sync = () => {
      const next = Boolean(getLastModalOverlay());
      setHasModal((prev) => (prev === next ? prev : next));
    };
    sync();
    visibilitySubscribers.add(sync);
    return () => {
      visibilitySubscribers.delete(sync);
    };
  }, []);

  return hasModal;
}

/**
 * Reactively tracks whether a non-modal overlay is masked behind an active
 * unrelated modal so its Radix dismiss layer and focus scope suspend cleanly.
 */
export function useHiddenBehindActiveModal(
  whenNonModal: boolean,
  overlayId: symbol | undefined,
  ancestorIds: readonly symbol[] | undefined,
): boolean {
  const [hidden, setHidden] = useState(() =>
    whenNonModal ? isHiddenBehindActiveModal(overlayId, ancestorIds) : false,
  );

  useLayoutEffect(() => {
    const sync = () => {
      const next = whenNonModal ? isHiddenBehindActiveModal(overlayId, ancestorIds) : false;
      setHidden((prev) => (prev === next ? prev : next));
    };
    sync();
    visibilitySubscribers.add(sync);
    return () => {
      visibilitySubscribers.delete(sync);
    };
  }, [whenNonModal, overlayId, ancestorIds]);

  return whenNonModal ? hidden : false;
}

/**
 * Defers mounting a nested modal's Radix portal content by one effect flush
 * when its enclosing overlay mounts in the same React commit so the child
 * modal's FocusScope and DismissableLayer stack cleanly on top of the parent's.
 */
export function useWaitForParentOverlay(parentId: symbol | null | undefined): boolean {
  const [ready, setReady] = useState(
    () => !parentId || activeOverlays.some((entry) => entry.id === parentId),
  );

  useEffect(() => {
    setReady(true);
  }, []);

  return ready;
}

/**
 * Re-runs accessibility visibility cleanup right after an enclosing Radix
 * modal content subtree unmounts (including delayed `Presence` teardown).
 */
export function OverlayAriaSync(): null {
  useEffect(() => {
    return () => {
      syncOverlayAriaVisibility();
    };
  }, []);
  return null;
}

/**
 * Forwards `Escape` from a `Toast` or `Tooltip` layer to the topmost exposed
 * active overlay when one is open. Returns `true` when an overlay was present.
 */
export function dispatchEscapeToTopOverlay(event: KeyboardEvent): boolean {
  const exposed = getExposedOverlays();
  const top = exposed[exposed.length - 1] ?? activeOverlays[activeOverlays.length - 1];
  if (!top) return false;
  top.onEscape(event);
  return true;
}

/**
 * Captures the active element before a controlled dialog opens and returns an
 * `onCloseAutoFocus` handler (plus an unmount fallback) that restores focus to
 * `openerRefOverride` (when provided) or the captured opener on close/unmount.
 */
export function useRestoreOpenerFocus(
  open: boolean,
  openerRefOverride?: RefObject<HTMLElement | null>,
): (event?: Event) => void {
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  if (open && !wasOpenRef.current && typeof document !== 'undefined') {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      openerRef.current = active;
    }
  }

  useLayoutEffect(() => {
    wasOpenRef.current = open;
  }, [open]);

  const restoreFocus = useCallback(
    (event?: Event) => {
      const opener = openerRefOverride?.current ?? openerRef.current;
      if (opener && opener.isConnected) {
        event?.preventDefault();
        opener.focus();
      }
    },
    [openerRefOverride],
  );

  useEffect(() => {
    if (!open) return;
    return () => {
      const opener = openerRefOverride?.current ?? openerRef.current;
      queueMicrotask(() => {
        if (
          opener &&
          opener.isConnected &&
          (document.activeElement === null || document.activeElement === document.body)
        ) {
          opener.focus();
        }
      });
    };
  }, [open, openerRefOverride]);

  return restoreFocus;
}
