import { Alert } from "@material-tailwind/react";
import DimensionsBingoCard from "./components/DimensionsBingoCard/DimensionsBingoCard";
import AppearanceCard from "./components/AppearanceBingo/AppearanceCard";
import CardAssigment from "./components/CardAssigment/CardAssigment";
import FiguresBingo from "./components/FiguresBingo/FiguresBingo";

// Importaciones de servicios
import bingoServices from "../../services/bingoService";
import bingoTemplateServices from "../../services/bingoTemplateService";

// Contextos
import { NewBingoContext } from "./context/NewBingoContext";
import { useLoading } from "../../context/LoadingContext";

import { useState, useContext, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CustomBingoViewHeader } from "./components/CustomBingoViewHeader";
import { CustomBingoTabs } from "./components/CustomBingoTabs";
import {
  handleAppearanceImageUploads,
  handleBingoValuesImageUploads,
} from "../../utils/imageUploadHelpers";

// Editor de una sala (/organizador/bingos/:id/editar) o de una plantilla
// (/organizador/plantillas/:id/editar, /organizador/plantillas/nueva).
const BingoConfig = ({ isTemplate: isTemplateProp = false }) => {
  const { bingo, updateBingo, resetBingo } = useContext(NewBingoContext);
  const { showLoading, hideLoading } = useLoading();
  const [modifiedBingoTemplate, setModifiedBingoTemplate] = useState(null);
  const [saving, setSaving] = useState(false);

  const { bingoId } = useParams();
  // Los componentes hijos esperan "true" o null (antes venía de la URL).
  const isTemplate = isTemplateProp ? "true" : null;

  const [showAlert, setShowAlert] = useState(false);
  const [alertData, setAlertData] = useState({
    color: "lightBlue",
    message: "",
  });

  const navigate = useNavigate();

  useEffect(() => {
    const getTemplateByIdToEdit = async () => {
      let response;
      if (isTemplate === "true") {
        response = await bingoTemplateServices.getTemplateById(bingoId);
      } else {
        response = await bingoServices.getBingoById(bingoId, showLoading, hideLoading );
      }
      updateBingo(response);
    };

    if (bingoId) {
      getTemplateByIdToEdit();
    } else {
      // Plantilla nueva: no arrastrar los datos del último bingo editado.
      resetBingo();
      setModifiedBingoTemplate(null);
    }
  }, [bingoId]);

  const sendBingoCreated = (customBingo) => {
    setModifiedBingoTemplate(customBingo);
  };

  //envia la info de la apariencia del carton
  const appearanceBingoCarton = (appearance) => {
    const customAppearance = appearance;
    setModifiedBingoTemplate({
      ...modifiedBingoTemplate,
      bingo_appearance: customAppearance,
    });
  };

  //crea un template del bingo
  const handleOnClickSendBingoCreated = async (e) => {
    e.preventDefault();
    if (!modifiedBingoTemplate) {
      triggerAlert("red", "Configura el bingo antes de crear la plantilla.");
      return;
    }
    setSaving(true);
    try {
      // copia del objeto bingo para realizar cambios sin mutarlo directamente
      let updatedBingo = { ...modifiedBingoTemplate };

      // Promesas para cargar imágenes de apariencia
      await handleAppearanceImageUploads(updatedBingo.bingo_appearance);

      // Promesas para cargar imágenes de cartón y balota
      await handleBingoValuesImageUploads(updatedBingo.bingo_values);

      // (Antes llamaba a bingoTemplateServices.createBingo, que no existe.)
      await bingoTemplateServices.createTemplate(modifiedBingoTemplate);
      navigate("/organizador");
    } catch (error) {
      console.log("Error en el envio de la configuración del bingo", error);
      triggerAlert(
        "red",
        "No se pudo crear la plantilla. Por favor, intenta nuevamente."
      );
    } finally {
      setSaving(false);
    }
  };

  const triggerAlert = (color, message) => {
    setAlertData({ color, message });
    setShowAlert(true);
    setTimeout(() => {
      setShowAlert(false);
    }, 3000);
  };

  //actualizar bingo
  const handleSendUpdateTemplateBingo = async (e) => {
    e.preventDefault();
    if (!modifiedBingoTemplate) {
      triggerAlert("lightBlue", "No hay cambios para guardar.");
      return;
    }
    setSaving(true);
    try {
      // copia del objeto bingo para realizar cambios sin mutarlo directamente
      let updatedBingo = { ...modifiedBingoTemplate };

      // Promesas para cargar imágenes de apariencia
      await handleAppearanceImageUploads(updatedBingo.bingo_appearance);

      // Promesas para cargar imágenes de cartón y balota
      await handleBingoValuesImageUploads(updatedBingo.bingo_values);

      let response;

      if (isTemplate === "true") {
        response = await bingoTemplateServices.updateTemplate(
          modifiedBingoTemplate._id,
          modifiedBingoTemplate,
          showLoading,
          hideLoading
        );
      } else {
        response = await bingoServices.updateBingo(
          modifiedBingoTemplate._id,
          modifiedBingoTemplate,
          showLoading,
          hideLoading
        );
      }
      const { status, message } = response;
      if (status === "Success") {
        let color = "green";
        let message = "Actualizado correctamente";
        triggerAlert(color, message);
      }
    } catch (error) {
      console.log("Error en el envio de la configuración del bingo", error);
      let color = "red";
      let message =
        "Hubo un error al enviar la configuración del bingo. Por favor, intenta nuevamente.";
      triggerAlert(color, message);
    } finally {
      setSaving(false);
    }
  };

  const deleteBingo = async () => {
    try {
      const { status } = await bingoServices.deleteBingo(bingoId, showLoading, hideLoading );

      if (status === "Success") {
        let color = "red";
        let message = "Eliminado correctamente";
        triggerAlert(color, message);
        setTimeout(() => {
          navigate("/organizador");
        }, 1000);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const deleteTemplate = async () => {
    try {
      const { status } = await bingoTemplateServices.deleteTemplate(bingoId);

      if (status === "Success") {
        let color = "red";
        let message = "Eliminado correctamente";
        triggerAlert(color, message);
        setTimeout(() => {
          navigate("/organizador");
        }, 1000);
      }
    } catch (error) {
      console.error(error);
    }
  };

  //Taps de los componentes que renderiza este componente BingoConfig
  const data = [
    {
      label: "Configurar Bingo",
      value: "configurar bingo",
      desc: <DimensionsBingoCard sendBingoCreated={sendBingoCreated} />,
    },
    {
      label: "Figuras",
      value: "figuras",
      desc: <FiguresBingo />,
    },
    {
      label: "Apariencia del cartón",
      value: "apariencia del cartón",
      desc: <AppearanceCard appearanceBingoCarton={appearanceBingoCarton} />,
    },
    {
      label: "Asignación de cartones",
      value: "asignación de cartones",
      desc: <CardAssigment />,
    },
  ];

  return (
    <div className="my-5 flex flex-col justify-center items-center">
      {showAlert && (
        <Alert
          color={alertData.color}
          onClose={() => setShowAlert(false)}
          className="fixed w-11/12 bottom-5 left-1/2 transform -translate-x-1/2 z-50 shadow"
        >
          {alertData.message}
        </Alert>
      )}
      <CustomBingoViewHeader
        name={modifiedBingoTemplate?.name || bingo?.name}
        isTemplate={!!isTemplateProp}
        isNew={!bingoId}
        bingoId={bingoId}
        saving={saving}
        onSave={bingoId ? handleSendUpdateTemplateBingo : handleOnClickSendBingoCreated}
        onDelete={isTemplateProp ? deleteTemplate : deleteBingo}
      />
      <CustomBingoTabs data={data} />
    </div>
  );
};

export default BingoConfig;
