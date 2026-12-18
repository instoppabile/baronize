export default {output:'standalone',poweredByHeader:false,logging:false,devIndicators:false,
  async headers(){return [{source:'/:path*',headers:[{key:'X-Frame-Options',value:'DENY'},{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'no-referrer'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=(), display-capture=(self)'},{key:'Cache-Control',value:'private, no-store, max-age=0'}]}];}
};
