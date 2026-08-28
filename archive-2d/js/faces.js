'use strict';
// ---- kids' photo faces: assets/faces/*.png first, else uploaded (localStorage, stays on device) ----
window.Faces = {
  img: { boy: null, girl: null },
  names: {
    boy: localStorage.getItem('sh_nb') || 'Veer',
    girl: localStorage.getItem('sh_ng') || 'Pari',
  },
  setName(s, v) {
    v = (v || '').trim().slice(0, 12) || (s === 'boy' ? 'Veer' : 'Pari');
    this.names[s] = v;
    localStorage.setItem(s === 'boy' ? 'sh_nb' : 'sh_ng', v);
  },
  load(cb) {
    ['boy', 'girl'].forEach(s => {
      const asset = new Image();
      asset.onload = () => { this.img[s] = asset; cb && cb(); };
      asset.onerror = () => {
        const d = localStorage.getItem('sh_face_' + s);
        if (d) {
          const im = new Image();
          im.onload = () => { this.img[s] = im; cb && cb(); };
          im.src = d;
        }
      };
      asset.src = 'assets/faces/' + s + '.png';
    });
  },
  pick(s, cb) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const im = new Image();
        im.onload = () => {
          const cv = document.createElement('canvas');
          cv.width = cv.height = 160;
          const c = cv.getContext('2d');
          const m = Math.min(im.width, im.height);
          c.drawImage(im, (im.width - m) / 2, (im.height - m) / 2 * .8, m, m, 0, 0, 160, 160);
          const d = cv.toDataURL('image/jpeg', .85);
          try { localStorage.setItem('sh_face_' + s, d); } catch (e) { }
          const out = new Image();
          out.onload = () => { this.img[s] = out; cb && cb(); };
          out.src = d;
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(f);
    };
    inp.click();
  },
  clear(s, cb) {
    localStorage.removeItem('sh_face_' + s);
    this.img[s] = null;
    cb && cb();
  },
};
