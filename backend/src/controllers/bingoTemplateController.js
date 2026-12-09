import BingoTemplateServices from '../services/bingoTemplate.service';
import sendResponse from '../utils/sendResponse';

// Plantillas de bingo. Un organizador ve las suyas y las del catálogo público
// (`is_public: true`, sin dueño editable desde la API).
class BingoTemplateController {
  // POST /bingoTemplate - Crea una plantilla privada del organizador
  async createBingo(req, res) {
    try {
      const template = await BingoTemplateServices.createBingo({
        ...req.body,
        creator_id: req.user.uid,
        is_public: false,
        is_template: true,
      });
      sendResponse(res, 201, template, 'Template created successfully');
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // GET /bingoTemplate/:id - Propia o del catálogo
  async getBingoById(req, res) {
    try {
      const template = await BingoTemplateServices.getBingoById(req.params.id);
      if (!template) {
        return sendResponse(res, 404, null, 'Template not found');
      }
      if (!template.is_public && template.creator_id !== req.user.uid) {
        return sendResponse(res, 403, null, 'No tienes permiso sobre esta plantilla.');
      }
      sendResponse(res, 200, template, 'Template retrieved successfully');
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // PUT /bingoTemplate/:id - Solo el dueño (lo valida la ruta)
  async updateBingo(req, res) {
    try {
      const template = await BingoTemplateServices.updateBingo(req.params.id, req.body);
      if (!template) {
        return sendResponse(res, 404, null, 'Template not found');
      }
      sendResponse(res, 200, template, 'Template updated successfully');
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // DELETE /bingoTemplate/:id - Solo el dueño (lo valida la ruta)
  async deleteBingo(req, res) {
    try {
      const result = await BingoTemplateServices.deleteBingo(req.params.id);
      if (!result) {
        return sendResponse(res, 404, null, 'Template not found');
      }
      sendResponse(res, 200, result, 'Template deleted successfully');
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // GET /bingoTemplate - Propias + catálogo
  async listAllBingos(req, res) {
    try {
      const templates = await BingoTemplateServices.listAllBingos({
        $or: [{ creator_id: req.user.uid }, { is_public: true }],
      });
      sendResponse(res, 200, templates, 'All templates retrieved successfully');
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }
}

export default new BingoTemplateController();
