declare module '*.ttf' {
  const data: ArrayBuffer;
  export default data;
}

declare module 'harfbuzzjs/hb.wasm' {
  const wasmModule: WebAssembly.Module;
  export default wasmModule;
}

declare module 'harfbuzzjs/hbjs.js' {
  export interface HbGlyph {
    g: number;
    cl: number;
    ax: number;
    ay: number;
    dx: number;
    dy: number;
  }
  export interface HbBlob {
    destroy(): void;
  }
  export interface HbFace {
    upem: number;
    destroy(): void;
  }
  export interface HbFont {
    setScale(xScale: number, yScale: number): void;
    setVariations(variations: Record<string, number>): void;
    glyphToPath(glyphId: number): string;
    destroy(): void;
  }
  export interface HbBuffer {
    addText(text: string): void;
    setDirection(dir: 'ltr' | 'rtl' | 'ttb' | 'btt'): void;
    setScript(script: string): void;
    setLanguage(lang: string): void;
    guessSegmentProperties(): void;
    json(): HbGlyph[];
    destroy(): void;
  }
  export interface HbInstance {
    createBlob(bytes: Uint8Array | ArrayBuffer): HbBlob;
    createFace(blob: HbBlob, index: number): HbFace;
    createFont(face: HbFace): HbFont;
    createBuffer(): HbBuffer;
    shape(font: HbFont, buffer: HbBuffer): void;
  }
  export default function hbjs(instance: WebAssembly.Instance): HbInstance;
}
