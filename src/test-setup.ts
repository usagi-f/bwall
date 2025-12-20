import "@testing-library/jest-dom";

// Mock for window.matchMedia
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

// Mock for ResizeObserver
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock for WebGL
HTMLCanvasElement.prototype.getContext = ((originalGetContext) =>
  function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
    if (type === "webgl" || type === "webgl2") {
      return {
        canvas: this,
        getExtension: () => null,
        getParameter: () => 0,
        createShader: () => ({}),
        shaderSource: () => {},
        compileShader: () => {},
        getShaderParameter: () => true,
        createProgram: () => ({}),
        attachShader: () => {},
        linkProgram: () => {},
        getProgramParameter: () => true,
        useProgram: () => {},
        createBuffer: () => ({}),
        bindBuffer: () => {},
        bufferData: () => {},
        enableVertexAttribArray: () => {},
        vertexAttribPointer: () => {},
        getAttribLocation: () => 0,
        getUniformLocation: () => ({}),
        uniform1f: () => {},
        uniform2f: () => {},
        uniform3f: () => {},
        uniform4f: () => {},
        uniformMatrix4fv: () => {},
        drawArrays: () => {},
        viewport: () => {},
        clearColor: () => {},
        clear: () => {},
        enable: () => {},
        disable: () => {},
        blendFunc: () => {},
        createTexture: () => ({}),
        bindTexture: () => {},
        texImage2D: () => {},
        texParameteri: () => {},
        activeTexture: () => {},
        pixelStorei: () => {},
        generateMipmap: () => {},
        deleteTexture: () => {},
        deleteBuffer: () => {},
        deleteProgram: () => {},
        deleteShader: () => {},
        isContextLost: () => false,
      };
    }
    return originalGetContext.apply(this, [type, ...args] as Parameters<typeof originalGetContext>);
  })(HTMLCanvasElement.prototype.getContext);
