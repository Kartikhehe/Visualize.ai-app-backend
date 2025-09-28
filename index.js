require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { generateExplanationAndVisualization } = require('./llmService');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(bodyParser.json());

// In-memory data storage for a single, running conversation
let questions = [];
let answers = {};
let questionCounter = 0;
let answerCounter = 0;

// SSE Client Management
let clients = [];

function broadcast(event, data) {
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  clients.forEach(client => client.res.write(message));
}

app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = Date.now();
  const newClient = { id: clientId, res };
  clients.push(newClient);
  
  req.on('close', () => {
    clients = clients.filter(client => client.id !== clientId);
  });
});

// GET all questions for the current chat
app.get('/api/questions', (req, res) => {
    res.json(questions);
});

// GET a specific answer
app.get('/api/answers/:id', (req, res) => {
  const answer = answers[req.params.id];
  if (answer) {
      res.json(answer);
  } else {
      res.status(404).send('Answer not found');
  }
});

// ✅ NEW: Endpoint to DELETE the current chat history
app.delete('/api/chat', (req, res) => {
  console.log('--- DELETE request received. Clearing chat history. ---');
  questions = [];
  answers = {};
  res.status(200).send({ message: 'Chat deleted successfully' });
});

// POST a new question to the current chat
app.post('/api/questions', async (req, res) => {
  const { userId, question } = req.body;
  if (!question) {
    return res.status(400).send('Question is required');
  }

  const newQuestion = {
    id: `q_${++questionCounter}`,
    userId,
    question,
    answerId: `a_${++answerCounter}`
  };
  questions.push(newQuestion);

  broadcast('question_created', newQuestion);

  // Respond to the client immediately
  res.status(201).json({ 
    questionId: newQuestion.id, 
    answerId: newQuestion.answerId 
  });

  // Then, process the LLM call in the background
  try {
    const llmResponse = await generateExplanationAndVisualization(question);

    const newAnswer = {
      id: newQuestion.answerId,
      text: llmResponse.text,
      visualization: llmResponse.visualization
    };
    answers[newAnswer.id] = newAnswer;

    broadcast('answer_created', newAnswer);

  } catch (error) {
    console.error("LLM service failed:", error);
    broadcast('error', { message: 'Failed to generate answer.' });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});