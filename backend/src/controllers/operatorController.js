import Operator from '../models/Operator.js';
import { httpError } from '../utils/httpError.js';

export async function listOperators(req, res, next) {
  try {
    const operators = await Operator.find().sort({ name: 1 });
    res.json(operators);
  } catch (error) {
    next(error);
  }
}

export async function getOperator(req, res, next) {
  try {
    const operator = await Operator.findById(req.params.id);

    if (!operator) {
      throw httpError(404, 'Operator not found');
    }

    res.json(operator);
  } catch (error) {
    next(error);
  }
}

export async function createOperator(req, res, next) {
  try {
    const operator = await Operator.create(req.body);
    res.status(201).json(operator);
  } catch (error) {
    next(error);
  }
}

export async function updateOperator(req, res, next) {
  try {
    const operator = await Operator.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!operator) {
      throw httpError(404, 'Operator not found');
    }

    res.json(operator);
  } catch (error) {
    next(error);
  }
}

export async function deleteOperator(req, res, next) {
  try {
    const operator = await Operator.findByIdAndDelete(req.params.id);

    if (!operator) {
      throw httpError(404, 'Operator not found');
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
