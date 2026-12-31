// Loads the 3D bike only once the chapter it lives in is open
const at=document.currentScript.src;addEventListener('load',()=>{const h=document.getElementById('bike');if(!h)return;const ro=new ResizeObserver(()=>{if(!h.clientWidth)return;ro.disconnect();const s=document.createElement('script');s.src=new URL('bike3d.js',at);document.body.append(s)});ro.observe(h)});
