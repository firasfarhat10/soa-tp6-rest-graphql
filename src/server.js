const { createApp } = require('./app');

async function start() {
  const { app } = await createApp();
  const port = Number(process.env.PORT || 5000);

  app.listen(port, () => {
    console.log(`Serveur TP6 demarre sur http://localhost:${port}`);
    console.log(`GraphQL disponible sur http://localhost:${port}/graphql`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
