const fs = require('fs');
const path = '/home/jhonier/Música/proyecto/finanzas-app/src/components/vivienda.tsx';
let data = fs.readFileSync(path, 'utf8');

const oldFunc = `  const openDetails = async (payment: HousingPaymentDto) => {
    setDetailsPayment(payment);
    setDetailsDocs[];
    setDetailsOpen(true);
    try {
      const docs = await housingDocumentApi.list(payment.id);
      const detailed = await Promise.all(
        docs.map(async (d) => {
          const full = await housingDocumentApi.get(payment.id, d.id);
          if (!full.data) return null;
          const dataUrl = `data:${full.mimeType ?? d.mimeType};base64,${full.data}`;
          return { id: d.id, fileName: d.fileName, mimeType: full.mimeType ?? d.mimeType, dataUrl };
        })
      );
      setDetailsDocs(detailed.filter((d): d is NonNullable<typeof d> => d !== null));
    } catch { notify("No se pudieron cargar los detalles del pago"); }
  };`;


const newFunc = `  const openDetails = async (payment: HousingPaymentDto) => {
    setDetailsPayment(payment);
    setDetailsDocs[];
    setDetailsLoading(true);
    setDetailsError(null);
    try {
      const docs = await housingDocumentApi.list(payment.id);
      const detailed = await Promise.all(
        docs.map(async (d) => {
          const full = await housingDocumentApi.get(payment.id, d.id);
          if (!full.data) return null;
          const dataUrl = `data:${full.mimeType ?? d.mimeType};base64,${full.data}`;
          return { id: d.id, fileName: d.fileName, mimeType: full.mimeType ?? d.mimeType, dataUrl };
        })
      );
      const hasError = detailed.some((d) => d === null);
      setDetailsDocs(detailed.filter((d): d is NonNullable<typeof d> => d !== null));
      if (hasError) {
        setDetailsError("No pudimos cargar la imagen.");
      } else if (detailed.length === 0) {
        setDetailsError("Este pago no tiene fotos adjuntas.");
      } else {
        setDetailsError(null);
      }
    } catch {
      setDetailsError("No pudimos cargar la imagen.");
    } finally {
      setDetailsLoading(false);
    }
  };`;


if (data.includes(oldFunc)) {
  data = data.replace(oldFunc, newFunc);
  fs.writeFileSync(path, data);
  console.log('FUNCIÓN REEMPLAZADA CORRECTAMENTE');
} else {
  console.log('No se encontró la función antigua para reemplazar');
}
