import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

// A stylized, thin accretion disk. The secondary arcs approximate the lensed
// image of the far side of the disk, rather than integrating geodesics.
export function orbit(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  camera.position.z = 10;
  const scene = new THREE.Scene();
  let seed = 22103;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const noise = new THREE.DataTexture(
    Uint8Array.from({ length: 512 * 512 }, () => random() * 256),
    512,
    512,
    THREE.RedFormat
  );
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.minFilter = noise.magFilter = THREE.LinearFilter;
  noise.needsUpdate = true;
  const uniforms = {
    tex: { value: noise },
    phase: { value: 0 },
    tilt: { value: 0 },
    pitch: { value: 0 },
    aspect: { value: 1 },
    center: { value: new THREE.Vector2() },
    scale: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
    varying vec2 coord;
    uniform sampler2D tex;
    uniform float phase,tilt,pitch,aspect,scale;
    uniform vec2 center;
    float n(vec2 p){return texture2D(tex,p/512.).r;}
    float gas(float r,float a) {
      vec2 uv=vec2(r*37.,a*4.+r*3.);
      float v=n(uv+vec2(0,phase*3.));
      v+=.53*n(uv*2.1+vec2(v*.7,-phase*5.));
      v+=.32*n(uv*4.3+vec2(0,phase*7.));
      return v;
    }
    vec3 heat(float k){
      return 1.-exp(-max(0.,k)*vec3(1.38,.45,.125));
    }
    void main(){
      vec2 p=(coord-center)*vec2(aspect,1.)*scale;
      float s=sin(tilt),c=cos(tilt);
      p=mat2(c,-s,s,c)*p;
      float r=length(p), a=atan(p.y,p.x);
      float h=max(.0,r-1.);
      vec3 col=vec3(.018,.025,.046)+vec3(.022,.033,.07)*exp(-r*.45);
      float mist=n(p*1.9+7.)*.55+n(p*4.)*.25+n(p*12.)*.2;
      col+=vec3(.135,.153,.32)*pow(mist,2.)*exp(-abs(p.y-.15*p.x)*.86);
      col+=vec3(.27,.084,.025)*exp(-h*1.5);
      float arc=abs(r-1.024);
      float angle=atan(p.y,p.x);
      float swirl=gas(r,angle+sin(phase)*.3);
      float top=smoothstep(-.15,.8,p.y);
      float edge=exp(-arc*5.6)*(.46+top*.55);
      float energy=edge*pow(swirl,2.6)*1.4;
      energy+=.57*exp(-abs(r-1.095)*38.)+2.8*exp(-arc*105.);
      energy+=.72*exp(-abs(r-1.005)*205.);
      col+=heat(energy)*vec3(1.,.92,.88);
      col=mix(vec3(.006,.006,.014),col,smoothstep(.997,1.012,r));
      // Intersect the view rays with an inclined plane. Warp the far edge.
      float y=p.y+.12*exp(-p.x*p.x*.47);
      float height=.19+pitch;
      float z=y/height;
      float d=length(vec2(p.x,z));
      float ang=atan(z,p.x);
      float lens=1.-smoothstep(.85,1.09,r);
      float mask=smoothstep(1.06,1.28,d)*(1.-smoothstep(2.,4.7,d));
      mask*=1.-smoothstep(-.10,.06,y)*lens;
      float streak=gas(d,ang*1.45+cos(phase)*.23);
      float wave=sin(9.*ang+phase*3.+d*4.);
      float band=pow(streak,2.6)*(.82+.18*wave);
      float glow=mask*(1.0+.44*sin(ang-.6))*pow(1.55/max(1.,d),1.7);
      vec3 disk=heat(band*glow*2.9);
      disk+=vec3(.17,.26,.52)*pow(max(0.,streak),3.)*mask*smoothstep(1.6,2.9,d);
      float rim=exp(-abs(d-1.22)*56.);
      disk+=vec3(.85,.55,.32)*rim*mask;
      col=mix(col,disk+col*.45,clamp(mask*2.,0.,1.));
      col+=vec3(.4,.12,.03)*exp(-abs(y)*6.)*exp(-abs(p.x)*.45)*smoothstep(.78,1.3,r);
      col+=vec3(.65,.33,.14)*exp(-abs(y)*62.)*smoothstep(.92,1.29,r)*exp(-abs(p.x)*.33);
      gl_FragColor=vec4(col,1.);
    }`,
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  bg.renderOrder = -1;
  bg.frustumCulled = false;
  scene.add(bg);
  const count = 4400,
    pos = new Float32Array(count * 3),
    colors = new Float32Array(count * 3);
  const stars = [];
  for (let i = 0; i < count; i++) {
    const ring = i < 1700,
      radius = 1.22 + random() ** 1.4 * 3.3;
    stars.push([
      random() * Math.PI * 2,
      radius,
      (random() - 0.5) * 0.14,
      ring ? Math.ceil(3.6 / radius ** 1.5) : 0,
    ]);
    pos.set([(random() - 0.5) * 24, (random() - 0.5) * 14, -3], 3 * i);
    const k = (0.12 + random() ** 5 * 0.88) * (ring ? 0.65 : 1);
    colors.set(ring ? [k, k * 0.8, k * 0.57] : [k * 0.7, k * 0.82, k], 3 * i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 0.012,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
    })
  );
  points.frustumCulled = false;
  scene.add(points);
  let aspect = 1;
  return (w, h, t, x = 0, y = 0, zoom = 1, hero = false) => {
    if (canvas.width !== w || canvas.height !== h)
      renderer.setSize(w, h, false);
    aspect = w / h;
    const phone = aspect < 0.93 && !hero,
      scale = (hero ? 4.05 : phone ? 6.6 / aspect : 5.6) / zoom;
    const cx = hero ? 0.765 : phone ? 0.5 : 0.672,
      cy = hero ? 0.516 : phone ? 0.44 : 0.5;
    const tilt = 0.24 + 0.055 * Math.sin(t) + x * 0.6,
      pitch = 0.042 * Math.cos(t) + y * 0.13;
    uniforms.phase.value = t;
    uniforms.tilt.value = tilt;
    uniforms.pitch.value = pitch;
    uniforms.center.value.set(cx, cy);
    uniforms.aspect.value = aspect;
    uniforms.scale.value = scale;
    camera.left = -cx * scale * aspect;
    camera.right = (1 - cx) * scale * aspect;
    camera.top = (1 - cy) * scale;
    camera.bottom = -cy * scale;
    camera.updateProjectionMatrix();
    const ct = Math.cos(tilt),
      st = Math.sin(tilt);
    for (let i = 0; i < 1700; i++) {
      const [a, r, v, speed] = stars[i],
        q = a + t * speed,
        xx = r * Math.cos(q),
        zz = r * Math.sin(q),
        yy = zz * (0.19 + pitch) + v - 0.12 * Math.exp(-xx * xx * 0.47);
      pos.set(
        [
          xx * ct - yy * st,
          xx * st + yy * ct,
          zz > 0 && xx * xx + yy * yy < 1 ? 16 : -zz,
        ],
        i * 3
      );
    }
    geo.attributes.position.needsUpdate = true;
    points.material.size = Math.max(1, h / 490);
    renderer.render(scene, camera);
  };
}
