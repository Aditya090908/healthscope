// Orthographic projection. The marker transform is the inverse of the shader's
// screen-to-geographic transform, including latitude tilt and longitude wrap.
const rad = Math.PI / 180;

export function project([longitude, latitude], camera) {
  const lambda = (longitude - camera.lon) * rad;
  const phi = latitude * rad;
  const tilt = camera.lat * rad;
  const x = Math.cos(phi) * Math.sin(lambda);
  const y = Math.sin(phi);
  const z = Math.cos(phi) * Math.cos(lambda);
  return {
    x: camera.x + camera.r * x,
    y: camera.y - camera.r * (y * Math.cos(tilt) - z * Math.sin(tilt)),
    visible: y * Math.sin(tilt) + z * Math.cos(tilt) > 0.13,
  };
}

const vertex = `#version 300 es
in vec2 pos;
void main() { gl_Position = vec4(pos, 0., 1.); }`;

const fragment = `#version 300 es
precision highp float;
uniform vec3 sphere;
uniform vec2 angle;
uniform sampler2D daylight;
uniform sampler2D night;
uniform float magnification;
uniform sampler2D clouds;
uniform float drift;
out vec4 color;
const float PI = 3.14159265;

void main() {
  vec2 p = (gl_FragCoord.xy - sphere.xy) / sphere.z;
  float d = length(p);
  float sun = clamp(.44 + dot(p, vec2(-.37,.58)), .07, 1.);
  vec3 halo = mix(vec3(.35,.42,.57),vec3(.52,.78,.94),smoothstep(-.65,.65,p.y-p.x*.6))*sun;
  if (d >= 1.) {
    float edge = (d-1.) * min(sphere.z, 850.);
    float aura = exp(-edge*.036)*.45 + exp(-edge*.28)*.86;
    color = vec4(halo*aura,min(1.,sun*aura));
    return;
  }
  float z = sqrt(1. - d*d);
  float s = sin(angle.y), c = cos(angle.y);
  vec2 uv = vec2(.5 + (atan(p.x, z*c-p.y*s)+angle.x)/(2.*PI),
                 .5 - asin(clamp(p.y*c+z*s, -1., 1.))/PI);
  // The sphere normal drives the terminator. The sun is artistic, not
  // a real-time astronomical model. Cartographic detail takes over up close.
  float nearMap = smoothstep(.78,2.25,magnification);
  float street = smoothstep(3.,14.,magnification);
  vec3 surface = textureLod(daylight,uv,0.).rgb;
  vec3 day = pow(surface,vec3(.84))*vec3(1.06,1.01,.97) + vec3(.028,.06,.086);
  vec3 atlas = mix(day*vec3(.62,.69,.7), vec3(.065,.145,.145),street*.94);
  vec3 earth = atlas;
  // At country and city scale the atlas fully covers lights and clouds.
  if (nearMap < 1.) {
    float diffuse = dot(vec3(p,z),normalize(vec3(-.82,.72,-.12)));
    float lit = smoothstep(-.14,.23,diffuse);
    vec3 raw = textureLod(night, uv, 0.).rgb;
    float lights = max(0., raw.r-.085-raw.b*.22);
    float glow = max(0.,textureLod(night,uv,2.).r-.15);
    vec3 dark = raw.b*vec3(.14,.33,.63)+vec3(.002,.012,.034);
    dark += vec3(1.,.65,.24)*(lights*1.65+glow*1.26)+vec3(.6,.38,.13)*smoothstep(.26,.72,lights);
    earth = mix(dark,day*(.60+.60*max(0.,diffuse)),lit);
    float cloud = textureLod(clouds,uv+vec2(drift,0.),0.).r;
    float detail = textureLod(clouds,uv*3. + vec2(drift,.12),0.).r;
    earth += vec3(.76,.88,1.)*cloud*(.11+.84*lit)*(.66+detail);
    earth += halo*(.45*exp(-z*3.) + 1.23*exp(-z*11.));
    earth += sun*vec3(.64,.84,1.)*exp(-z*22.);
    earth = mix(earth,atlas,nearMap);
  }
  vec2 grid = uv*vec2(36.,18.)*(street>.8?10.:1.);
  vec2 line=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.00001));
  earth += vec3(.037,.043,.038)*(1.-smoothstep(.0,.85,min(line.x,line.y)))*nearMap;
  color = vec4(earth,1.);
}`;

function renderer(gl, textures) {
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, 'pos');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const uniform = name => gl.getUniformLocation(program, name);
  const maps = textures.map((image, i) => {
    const map = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(uniform(['night','clouds','daylight'][i]), i);
    return map;
  });
  const magnification = uniform('magnification');
  const sphere = uniform('sphere'), angle = uniform('angle'), drift = uniform('drift');
  return {
    draw(camera, scale, time) {
      const {width, height} = gl.canvas;
      gl.viewport(0, 0, width, height);
      gl.uniform3f(sphere, camera.x*scale, height-camera.y*scale, camera.r*scale);
      gl.uniform2f(angle, camera.lon*rad, camera.lat*rad);
      gl.uniform1f(magnification,camera.r / Math.min(camera.w,camera.h));
      gl.uniform1f(drift, time / 1600000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      maps.forEach(map => gl.deleteTexture(map));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

// Devices without WebGL use a smaller rasterized sphere with the same camera.
// Limit the number of CPU samples independently of the display's pixel ratio.
function software(canvas, image) {
  const ctx = canvas.getContext('2d');
  const src = document.createElement('canvas');
  src.width = 2048;
  src.height = 1024;
  const surface = src.getContext('2d');
  surface.drawImage(image, 0, 0, 2048, 1024);
  const pixels = surface.getImageData(0, 0, 2048, 1024).data;
  let result;
  return {
    draw(camera, scale) {
      const {width, height} = canvas;
      if (result?.width !== width || result.height !== height) {
        result = ctx.createImageData(width, height);
      } else {
        result.data.fill(0);
      }
      const s = Math.sin(camera.lat*rad), c = Math.cos(camera.lat*rad);
      const origin = 1024 + camera.lon*rad*1024/Math.PI;
      for (let y=0; y<height; y++) {
        const v = (camera.y-y/scale)/camera.r;
        if (Math.abs(v)>1) continue;
        const extent = Math.sqrt(1-v*v)*camera.r;
        const end = Math.min(width, Math.floor((camera.x+extent)*scale)+1);
        for (let x=Math.max(0, Math.ceil((camera.x-extent)*scale)); x<end; x++) {
          const u = (x/scale-camera.x)/camera.r;
          const z = Math.sqrt(1-u*u-v*v);
          if (!(z >= 0)) continue;
          const col = (origin + Math.atan2(u,z*c-v*s)*1024/Math.PI) & 2047;
          const row = Math.min(1023, Math.floor(512-Math.asin(v*c+z*s)*1024/Math.PI));
          const i = (row*2048+col)*4, j = (y*width+x)*4;
          const edge = Math.exp(-z*8);
          result.data[j] = pixels[i]*.3 + edge*60;
          result.data[j+1] = pixels[i]*1.2 + edge*180;
          result.data[j+2] = pixels[i+2]+pixels[i]*.58 + edge*255;
          result.data[j+3] = 255;
        }
      }
      ctx.putImageData(result, 0, 0);
    },
    dispose() {},
  };
}

export async function createEarth(canvas, fallback, signal, progress) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false });
  const small = !gl || innerWidth < 700 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096;
  let ready = 0;
  const load = async file => {
    const image = new Image();
    image.src = import.meta.env.BASE_URL + file + '.webp';
    await image.decode();
    if (!signal.aborted) progress(++ready);
    return image;
  };
  let night;
  try {
    night = await load(small ? 'earth-small' : 'earth-night');
  } catch (error) {
    if (small || signal.aborted) throw error;
    night = await load('earth-small');
  }
  signal.throwIfAborted();
  if (gl) {
    try {
      const [clouds,day] = await Promise.all([load('clouds'),load(small?'day-small':'day')]);
      signal.throwIfAborted();
      if (gl.isContextLost()) throw Error('WebGL context lost during loading');
      const gpu = renderer(gl, [night, clouds, day]);
      return { ...gpu, canvas, gpu: true, fallback: () => ({
        ...software(fallback, night), canvas: fallback, gpu: false,
      }) };
    } catch {
      // Only fall back to the night texture if the journey is still active.
      signal.throwIfAborted();
    }
  }
  return { ...software(fallback, night), canvas: fallback, gpu: false };
}
