// Loads the 3D bike only once the chapter it lives in is open
addEventListener('load',()=>{const h=document.getElementById('bike');if(!h)return;const ro=new ResizeObserver(()=>{if(!h.clientWidth)return;ro.disconnect();const s=document.createElement('script');s.src='bike/bike3d.js';document.body.append(s)});ro.observe(h)});
