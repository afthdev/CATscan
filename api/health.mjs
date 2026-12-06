import { handleBffRequest } from '../server/index.mjs';

export default async function handler(req, res) {
  req.url = '/api/health';
  return handleBffRequest(req, res);
}
