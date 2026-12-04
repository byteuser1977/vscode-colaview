// pele/lazy 本地类型声明：pele 未随包发布可直接解析的子路径声明，
// 项目 tsconfig 的 moduleResolution 不认 exports 子路径（与 colamd-renderer.d.ts 同因）。
declare module 'pele/lazy' {
    export interface RenderResult {
        svg: string;
        type: string;
        [key: string]: unknown;
    }
    export interface RenderOptions {
        measurer?: unknown;
        fontFamily?: string;
        fontFamilyMono?: string;
        fontSize?: number;
        idPrefix?: string;
        responsive?: boolean;
        maxWidth?: number;
        [key: string]: unknown;
    }
    export function renderAsync(text: string, options?: RenderOptions): Promise<RenderResult>;
    export function load(type: string | null): Promise<boolean>;
}
