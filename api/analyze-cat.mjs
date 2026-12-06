import { handleBffRequest } from '../server/index.mjs';

export default async function handler(req, res) {
  req.url = '/api/analyze-cat';
  return handleBffRequest(req, res);
}
