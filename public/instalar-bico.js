'use strict';
// Register the existing notifications worker for the shortcut too. No permission prompts or offline caching.
if(isSecureContext&&'serviceWorker' in navigator)navigator.serviceWorker.register('/bico-sw.js',{scope:'/'}).catch(()=>{});
