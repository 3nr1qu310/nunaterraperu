export const site = {
  name: 'Nuna Terra Perú',
  slogan: 'El alma del Perú en cada destino.',
  description: 'Agencia boutique de viajes por Perú. Paquetes turísticos, tours y experiencias personalizadas por costa, sierra y selva.',
  whatsapp: '+51 978 388 196',
  whatsappUrl: 'https://wa.me/51978388196',
  email: 'info@nunaterraperu.com',
  location: 'Cusco, Perú',
  /** Datos legales del titular (según SUNAT) — requeridos por MINCETUR/INDECOPI */
  legal: {
    businessName: 'LENDAN S.A.C.',
    tradeName: 'NUNA TERRA PERU',
    ruc: '20616105737',
    address: 'Pj. Virgen Concepción, Asoc. Saire, Santiago, Cusco, Perú',
    phone: '+51 963 797 348',
    phoneUrl: 'tel:+51963797348',
    email: 'reclamos@nunaterraperu.com',
    complaintsBookPath: '/libro-de-reclamaciones',
    esnnaPath: '/prevencion-esnna',
    /** Constancia del Directorio Nacional de Prestadores de Servicios Turísticos Calificados.
     *  Dejar en null hasta que MINCETUR apruebe la Declaración Jurada; luego poner la URL del PDF/enlace. */
    mincetur: {
      approved: false,
      certificateUrl: null as string | null,
    },
  },
  socials: {
    instagram: 'https://www.instagram.com/nunaterraperu/',
    facebook: 'https://www.facebook.com/nunaterraperu/',
    tiktok: 'https://www.tiktok.com/@nunaterraperu',
    tripadvisor: 'https://www.tripadvisor.com/Attractions-g303447-Activities-c46-c12-s12-nuna_terra_peru.html',
    googleMaps: 'https://maps.google.com/?q=Nuna+Terra+Perú',
  }
};
