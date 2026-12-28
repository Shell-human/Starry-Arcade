/* The island, gem and spell tables share one private-seat renderer.
 * Install them together only after both module and board geometry are ready. */
(() => {
  'use strict';
  let task,
    attempt = 0;
  const games = ['magic', 'island', 'gems'];
  function prepare() {
    if (!task)
      task = import('/static/packs/desk/extra.js?v=430&r=' + attempt)
        .then((module) => {
          const ready = games.map((id) => [id, module.deskRenderer(id)]);
          for (const [id, renderer] of ready) GameRenderers[id] = renderer;
        })
        .catch((error) => {
          task = null;
          attempt++;
          throw error;
        });
    return task;
  }
  for (const id of games) GameRenderers[id] = { prepare };
})();
