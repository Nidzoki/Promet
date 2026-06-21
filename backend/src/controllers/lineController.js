import Line from '../models/Line.js';
import { httpError } from '../utils/httpError.js';

export async function listLines(req, res, next) {
  try {
    const filter = {};

    if (req.query.operatorId) {
      filter.operatorId = req.query.operatorId;
    }

    if (req.query.active !== undefined) {
      filter.active = req.query.active === 'true';
    }

    const lines = await Line.find(filter).sort({ name: 1, direction: 1 });

    res.json(lines);
  } catch (error) {
    next(error);
  }
}

export async function getLine(req, res, next) {
  try {
    const line = await Line.findById(req.params.id);

    if (!line) {
      throw httpError(404, 'Line not found');
    }

    res.json(line);
  } catch (error) {
    next(error);
  }
}

export async function createLine(req, res, next) {
  try {
    const line = await Line.create(req.body);

    res.status(201).json(line);
  } catch (error) {
    next(error);
  }
}

export async function updateLine(req, res, next) {
  try {
    const line = await Line.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!line) {
      throw httpError(404, 'Line not found');
    }

    res.json(line);
  } catch (error) {
    next(error);
  }
}

export async function deleteLine(req, res, next) {
  try {
    const line = await Line.findByIdAndDelete(req.params.id);

    if (!line) {
      throw httpError(404, 'Line not found');
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
