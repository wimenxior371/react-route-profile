import { expect } from "bun:test";
import { Window } from "happy-dom";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

export const window = new Window({ width: 1024, height: 768 });
export const document = window.document;

Object.assign(globalThis, {
  window,
  document,
  HTMLElement: window.HTMLElement,
  SVGElement: window.SVGElement,
  Event: window.Event,
  Node: window.Node,
  getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  },
  cancelAnimationFrame() {},
  IS_REACT_ACT_ENVIRONMENT: true,
});

export class ResizeObserverStub {
  static active = new Set<ResizeObserverStub>();
  private targets = new Set<Element>();
  constructor(private receive: ResizeObserverCallback) {}

  observe(target: Element) {
    this.targets.add(target);
    ResizeObserverStub.active.add(this);
    this.notify();
  }
  disconnect() {
    this.targets.clear();
    ResizeObserverStub.active.delete(this);
  }
  notify() {
    this.receive([...this.targets].map((target) => {
      const width = target.tagName === "HEADER" ? 800 : 640;
      const height = target.tagName === "HEADER" ? 70 : 240;
      const size = [{ inlineSize: width, blockSize: height }];
      return { target, contentRect: { width, height }, contentBoxSize: size, borderBoxSize: size };
    }) as ResizeObserverEntry[], this);
  }
}
Object.assign(globalThis, { ResizeObserver: ResizeObserverStub });
Object.assign(window, { ResizeObserver: ResizeObserverStub });
Object.defineProperties(window.HTMLElement.prototype, {
  clientWidth: { get: () => 640 },
  clientHeight: { get: () => 240 },
  offsetWidth: { get: () => 640 },
  offsetHeight: { get: () => 240 },
});
window.HTMLElement.prototype.getBoundingClientRect = function () {
  return new window.DOMRect(0, 0, 640, 240);
};

// Autoplay must first render a paused pivot. Wait for the observable
// transition so a slow test machine does not need an exact timer schedule.
export async function expectDelayedPlayback(pauseButton: () => unknown) {
  expect(pauseButton()).toBeNull();
  for (let i = 0; i < 30 && !pauseButton(); i++) {
    await act(async () => { await Bun.sleep(50); });
  }
  expect(pauseButton()).toBeTruthy();
}

export function mount() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container as unknown as HTMLElement);
  return {
    container,
    render: async (component: ReactNode) => {
      await act(async () => root.render(component));
    },
    unmount: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}
