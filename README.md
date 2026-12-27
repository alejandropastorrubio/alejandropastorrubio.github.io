# alejandropastorrubio.github.io

**A 3D brain where each neuron is one of my projects: https://alejandropastorrubio.github.io**

Scroll to travel from neuron to neuron, drag to turn the brain, or ask it a question. Two neurons are joined when the projects share a library.

- `shape.js`: the brain itself, a distance field folded by noise. There is no 3D model file.
- `app.js`: the scene, the camera and the agent steps, with three.js.
- `search.js`: a TF-IDF search over the project READMEs. It runs in the browser and uses no language model.
- `img/`: one picture per project. Screens come from the projects themselves, and drawings are marked as illustrations.
- `data.js`: the projects and their links, generated from their READMEs and dependency files.

There is no build step: serve the folder with `python3 -m http.server`.

The source lives in the `brain/` folder of [my profile repository](https://github.com/alejandropastorrubio/alejandropastorrubio), with the scripts that generate `data.js`. This repository is the published copy.

three.js is under the [MIT licence](vendor/three.LICENSE.txt).
