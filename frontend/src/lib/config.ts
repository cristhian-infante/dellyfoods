export const APP_CONFIG = {
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  appName: import.meta.env.VITE_APP_NAME || 'TIENDA',
  appCoverImage: import.meta.env.VITE_APP_COVER_IMAGE || "/images/portada.jpg",
  appLogoImage: import.meta.env.VITE_APP_LOGO_IMAGE || "/images/logos/delipunto.jpg",
  appLogoImageHorizontal: import.meta.env.VITE_APP_LOGO_IMAGE_HORIZONTAL || "/images/logos/dellyfoods-horizontal.png",
};