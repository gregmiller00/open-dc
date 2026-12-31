# Contributing

Corrections from people who know the streets are the most useful thing you can send.

**Report a mistake.** In the game, choose "Report a mistake" under the corner map. It opens an issue on GitHub with the place filled in. Say what is wrong and how you know: you were there on a date, or a public source. Nothing is sent until you press the button there. Reports are public and need a free GitHub account.

**Send a change**

1. `npm install`, `npm start`, and read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). For a building front read [docs/FACADES.md](docs/FACADES.md), for a landmark [docs/LANDMARKS.md](docs/LANDMARKS.md), for a park, playground or schoolyard [docs/PARKS.md](docs/PARKS.md).
2. Keep the change small and about one thing. Include the rebuilt files in `public/data` that belong to it.
3. Run `npm run lint` and `npm test`. For `pipeline/` or `facades/`, run the [Python checks](README.md#check-a-change) too. The pull request runs them all again.
4. Look at it in the browser by day and at night, and add a before and after picture to the pull request.
5. Say where your facts come from, and what is a guess.

**Name new landmarks and regions.** A modelled landmark is `landmarks/<id>.mjs` with `meta.name`. A walkable area is an entry in `regions.json`. `CHANGELOG.md` is rebuilt from those lists: run `npm run changelog`. The pull request checks that the file matches, and updates it on branches in this repository.

**Sources.** Use only data whose licence allows it, and add it to [DATA_LICENSES.md](DATA_LICENSES.md). Do not copy measurements, names or images from Google Maps, Street View, Apple Maps or similar services. "Street photo" under the corner map opens Street View on the street where you stand: look, but do not copy measurements, names or images. You may look at a photo to learn how a building looks. Do not add the photo itself, a texture made from it, or someone else's 3D model, unless its licence allows it and you name it.

**Leave out** anything about private people, and details of security arrangements at any building.

**AI tools** are welcome; this project was made with them. You are responsible for checking what they produce.

By contributing you agree that your code is under the MIT licence and your data under the terms in [DATA_LICENSES.md](DATA_LICENSES.md).
