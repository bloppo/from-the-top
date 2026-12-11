const express = require('express');

const app = express();

const port = 3001;

app.use(express.json());

app.get('/api/hello', (req, res) => {
    res.json({message: 'Hello World!'});
})

app.listen(port, () => {console.log(`Server started on port ${port}`)})
