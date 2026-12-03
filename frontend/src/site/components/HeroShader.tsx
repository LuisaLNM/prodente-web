import { useEffect, useRef } from 'react';

/*
 * Fundo animado do herói: um "shader" WebGL (programa que roda na placa de vídeo)
 * desenha manchas verdes que se movem devagar, como fumaça. Portado do protótipo.
 *
 * Cuidados de desempenho e acessibilidade:
 * - desenha em meia resolução (é um borrão, ninguém percebe) → 4x menos trabalho;
 * - pausa quando o herói sai da tela (IntersectionObserver) ou a aba fica escondida;
 * - com "reduzir movimento" desenha um único quadro parado;
 * - se o navegador não tiver WebGL, o canvas some e fica só o gradiente em CSS.
 */

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

// Ruído fractal (fbm) deformado por ele mesmo ("domain warping") → formas orgânicas.
const FRAG = `precision mediump float;uniform vec2 r;uniform float t;uniform vec3 c;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,w=.5;for(int i=0;i<4;i++){v+=w*n(p);p=p*2.03+vec2(1.7,9.2);w*=.5;}return v;}
void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(r.x/r.y,1.)*1.6;
vec2 q=vec2(fb(p+t*.03),fb(p+vec2(5.2,1.3)-t*.025));
float f=fb(p+2.2*q+vec2(t*.02,-t*.015));
float k=smoothstep(.3,.95,f)*.32+smoothstep(.6,1.05,f+q.x*.35)*.3;
k*=mix(.2,1.,smoothstep(.05,.75,uv.x));
gl_FragColor=vec4(c*k,k);}`;

/** Verde da marca (#1BB177) em RGB 0..1 — igual no claro e no escuro, como no protótipo. */
const COR: [number, number, number] = [0x1b / 255, 0xb1 / 255, 0x77 / 255];

export function HeroShader({ className }: { className?: string }) {
    const ref = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const cv = ref.current;
        if (!cv) return;
        const gl = cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
        if (!gl) { cv.style.display = 'none'; return; }

        const compilar = (tipo: number, src: string) => {
            const s = gl.createShader(tipo)!;
            gl.shaderSource(s, src);
            gl.compileShader(s);
            return s;
        };
        const prog = gl.createProgram()!;
        gl.attachShader(prog, compilar(gl.VERTEX_SHADER, VERT));
        gl.attachShader(prog, compilar(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.style.display = 'none'; return; }
        gl.useProgram(prog);

        // Um triângulo gigante que cobre a tela inteira (truque clássico: 3 vértices em vez de 6).
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'p');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const uR = gl.getUniformLocation(prog, 'r');
        const uT = gl.getUniformLocation(prog, 't');
        gl.uniform3fv(gl.getUniformLocation(prog, 'c'), COR);

        const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const t0 = performance.now();
        let raf = 0;
        let visivel = true;

        const desenhar = () => {
            const escala = 0.5;
            const w = Math.max(2, Math.round(cv.clientWidth * escala));
            const h = Math.max(2, Math.round(cv.clientHeight * escala));
            if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
            gl.uniform2f(uR, w, h);
            gl.uniform1f(uT, reduzir ? 12 : (performance.now() - t0) / 1000 + 12);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
        const loop = () => {
            cancelAnimationFrame(raf);
            desenhar();
            if (!reduzir && visivel && !document.hidden) raf = requestAnimationFrame(loop);
        };

        const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) loop(); });
        io.observe(cv);
        const aoMudarAba = () => { if (!document.hidden) loop(); };
        document.addEventListener('visibilitychange', aoMudarAba);
        const ro = new ResizeObserver(() => { if (reduzir || !visivel) desenhar(); });
        ro.observe(cv);
        loop();

        return () => {
            cancelAnimationFrame(raf);
            io.disconnect();
            ro.disconnect();
            document.removeEventListener('visibilitychange', aoMudarAba);
            // Não chamamos loseContext(): no modo de desenvolvimento o React monta o efeito duas vezes
            // e o segundo uso pegaria um contexto "perdido". O navegador libera tudo ao remover o canvas.
        };
    }, []);

    return <canvas ref={ref} aria-hidden="true" className={className} />;
}
