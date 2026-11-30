import { ELECTRICITY_PRICE, WATER_PRICE } from './config.js';

export function currentPeriod(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

export function isValidPeriod(value) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value || ''));
}

export function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function calculateInvoice({
  roomFee = 0,
  electricityStart = 0,
  electricityEnd = 0,
  waterStart = 0,
  waterEnd = 0,
  electricityPrice = ELECTRICITY_PRICE,
  waterPrice = WATER_PRICE,
}) {
  const electricityUsage = Math.max(0, Number(electricityEnd) - Number(electricityStart));
  const waterUsage = Math.max(0, Number(waterEnd) - Number(waterStart));
  const electricityFee = roundMoney(electricityUsage * Number(electricityPrice));
  const waterFee = roundMoney(waterUsage * Number(waterPrice));
  const roomFeeValue = roundMoney(roomFee);
  return {
    roomFee: roomFeeValue,
    electricityFee,
    waterFee,
    total: roundMoney(roomFeeValue + electricityFee + waterFee),
    electricityUsage,
    waterUsage,
    electricityPrice: Number(electricityPrice),
    waterPrice: Number(waterPrice),
  };
}
