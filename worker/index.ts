import { onRequest } from "../functions/api/[[path]].ts";

export default {
  fetch(request: Request, env: Record<string, string | undefined>) {
    return onRequest({ request, env });
  },
};
