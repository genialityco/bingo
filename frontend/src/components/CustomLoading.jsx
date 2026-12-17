import { useLoading } from "../context/LoadingContext";

export const CustomLoading = ({ text = "Estamos cargando la información" }) => {
  const { isLoading } = useLoading();

  if (!isLoading) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink-950/85">
      <img src="/kinemo/isotipo-kinemo.svg" alt="" className="h-16 w-16 animate-spin" />
      <p role="status" className="mt-5 px-4 text-center font-semibold text-cream">{text}</p>
    </div>
  );
};
