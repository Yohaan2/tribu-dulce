import type { MetadataRoute } from 'next';

/** El rastreo se permite a propósito: para respetar el "noindex" de cada página, el buscador tiene que poder leerla. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' } };
}
