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
uniform sampler2D night;
uniform sampler2D clouds;
uniform float drift;
out vec4 color;
const float PI = 3.14159265;

void main() {
  vec2 p = (gl_FragCoord.xy - sphere.xy) / sphere.z;
  float d = length(p);
  float sun = clamp(.58 + dot(p, vec2(-.38,.42)), .13, 1.);
  vec3 halo = vec3(.18,.52,1.) * sun;
  if (d >= 1.) {
    float edge = (d-1.) * min(sphere.z, 850.);
    color = vec4(halo * (exp(-edge*.082)*.46 + exp(-edge*.48)*.64), 1.);
    return;
  }
  float z = sqrt(1. - d*d);
  float s = sin(angle.y), c = cos(angle.y);
  vec2 uv = vec2(.5 + (atan(p.x, z*c-p.y*s)+angle.x)/(2.*PI),
                 .5 - asin(clamp(p.y*c+z*s, -1., 1.))/PI);
  vec3 raw = textureLod(night, uv, 0.).rgb;
  float light = max(0., raw.r - .09 - raw.b*.25);
  float glow = max(0., textureLod(night, uv, 2.2).r - .16);
  vec3 gold = vec3(1.,.50,.095);
  vec3 earth = vec3(.78,.84,.68) * raw * (.66 + .82*sun);
  earth += gold * (light * 1.7 + glow * 1.25) + vec3(.42,.24,.06)*smoothstep(.38,.9,light);
  float cloud = textureLod(clouds, uv + vec2(drift,0.), 0.).r;
  float detail = textureLod(clouds, uv*3. + vec2(drift, .12), 0.).r;
  earth += vec3(.85,.88,.92)*cloud*(.14 + sun*sun*.58)*(.62+detail*1.3);
  // Ten degree graticule, softened at grazing angles.
  vec2 grid = uv * vec2(36.,18.);
  vec2 line = abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
  earth += .085 * (1.-smoothstep(.0,.85,min(line.x,line.y))) * smoothstep(.15,.45,z);
  earth += halo * (.28*exp(-z*4.) + .94*exp(-z*15.));
  earth += sun * vec3(.63,.81,1.) * exp(-z*23.);
  color = vec4(earth, 1.);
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
    gl.uniform1i(uniform(i ? 'clouds' : 'night'), i);
    return map;
  });
  const sphere = uniform('sphere'), angle = uniform('angle'), drift = uniform('drift');
  return {
    draw(camera, scale, time) {
      const {width, height} = gl.canvas;
      gl.viewport(0, 0, width, height);
      gl.uniform3f(sphere, camera.x*scale, height-camera.y*scale, camera.r*scale);
      gl.uniform2f(angle, camera.lon*rad, camera.lat*rad);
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
  return {
    draw(camera, scale) {
      const {width, height} = canvas;
      const result = ctx.createImageData(width, height);
      const s = Math.sin(camera.lat*rad), c = Math.cos(camera.lat*rad);
      for (let y=0; y<height; y++) {
        const v = (camera.y-y/scale)/camera.r;
        for (let x=Math.max(0, Math.floor((camera.x-camera.r)*scale)); x<width; x++) {
          const u = (x/scale-camera.x)/camera.r;
          const z = Math.sqrt(1-u*u-v*v);
          if (!(z >= 0)) continue;
          const col = (1024 + (Math.atan2(u,z*c-v*s)+camera.lon*rad)*1024/Math.PI) & 2047;
          const row = Math.min(1023, Math.floor(512-Math.asin(v*c+z*s)*1024/Math.PI));
          const i = (row*2048+col)*4, j = (y*width+x)*4;
          const edge = Math.exp(-z*8);
          result.data[j] = pixels[i]*1.35 + edge*60;
          result.data[j+1] = pixels[i+1] + edge*155;
          result.data[j+2] = pixels[i+2]*.86 + edge*255;
          result.data[j+3] = 255;
        }
      }
      ctx.putImageData(result, 0, 0);
    },
    dispose() {},
  };
}

export async function createEarth(canvas, fallback) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  const small = !gl || innerWidth < 700 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096;
  const load = async file => {
    const image = new Image();
    image.src = import.meta.env.BASE_URL + file + '.webp';
    await image.decode();
    return image;
  };
  const night = await load(small ? 'earth-small' : 'earth-night');
  if (gl) {
    try {
      const gpu = renderer(gl, [night, await load('clouds')]);
      return { ...gpu, canvas, gpu: true };
    } catch (e) {
      console.warn('Using the lightweight globe', e);
    }
  }
  return { ...software(fallback, night), canvas: fallback, gpu: false };
}
