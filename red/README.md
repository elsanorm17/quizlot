# Quizlot
# Elsa Norman, Irene Chen, Tina Lin 

Quizlot is a studying application (not pay walled), where you can create flashcard sets that to help you along your study journey. This appliction serves as a platform to make new friends and and challenge existings ones to a knowledge battle to see who can climb to the top of the leaderboard. 

## Set Up 

### Backend Set Up 
Requires Python 3.11+ or higher 

```bash
In terminal type: 

‘cd backend’

Set up your virtual environment:


‘python -m venv .venv’

 On macOS:
‘python3 -m venv .venv‘

Activate virtual enviornment: 

'.venv\Scripts\activate'

On macOS:
'source .venv/bin/activate'

Install dependences and configure env variables 

'pip install -r requirements.txt'

'copy .env.example .env'

On macOS: 
'cp .env.example .env'


Lastly start the backend server:

uvicorn app.main:app --reload
```


### Frontend Set up
In a seperate terminal 
Run: 
```bash
cd frontend 

npm install 

copy .env.example .env

On macOS: 
cp .env.example .env

npm run dev 
```
Go to local URL printed by vite. 

### Database Set up 
``` bash
Create a MySQL database and run database/schema.sql

In backend/.env, configure the database credentials:
DB_HOST =[your host] 
DB_PORT =[your port]
DB_NAME = quizlot
DB_USER =[your username]
DB_PASSWORD =[your password]

Then set QUIZLOT_SECRET_KEY to a long randomly generate value. 
```
