const TelegramBot = require('node-telegram-bot-api');
const fetch = require('node-fetch');

const token = '8985395967:AAGS-j320iLo4vKOb5t3eCq5zgHe9UcW2g8'; // သင်ရရှိထားသော Bot Token
const githubRepo = 'YOUR_GITHUB_USERNAME/myanmar-date-bot'; // GitHub repo URL

const bot = new TelegramBot(token, { polling: true });

// GitHub မှ database ကို fetch လုပ်မည်
async function getUsers() {
  const response = await fetch(`https://raw.githubusercontent.com/${githubRepo}/main/users.json`);
  const data = await response.json();
  return data;
}

// GitHub မှ database ကို update လုပ်မည်
async function updateUsers(users) {
  await fetch(`https://api.github.com/repos/${githubRepo}/contents/users.json`, {
    method: 'PUT',
    headers: {
      'Authorization': 'token YOUR_GITHUB_PERSONAL_ACCESS_TOKEN',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: 'Update users',
      content: Buffer.from(JSON.stringify(users)).toString('base64'),
      sha: '', // sha မလိုအပ်ပါက မပါစေနိုင်ပါ
    }),
  });
}

// Chat commands
bot.onText(/\/start/, (msg) => {
  bot.sendMessage(msg.chat.id, 'မင်္ဂလာပါ! မြှားနတ်မောင် Dating Bot ကိုကြိုဆိုပါတယ်။ မင်္ဂလာအချစ်များစွာ ရရှိဖို့အတွက် /match ကို ရိုက်ပါ။');
});

bot.onText(/\/match/, async (msg) => {
  const users = await getUsers();
  const userId = msg.from.id;

  // အသစ် user ထည့်ရန်
  if (!users[userId]) {
    users[userId] = {
      id: userId,
      name: msg.from.first_name,
      gender: null,
      age: null,
      match: null,
    };
    await updateUsers(users);
  }

  // အသုံးပြုသူ၏ gender, age ရွေးချယ်ရန်
  bot.sendMessage(msg.chat.id, 'ကျေးဇူးပြု၍ မိမိ လိင်ကို ရွေးချယ်ပါ။', {
    reply_markup: {
      inline_keyboard: [
        [{ text: 'အမျိုးသား', callback_data: 'gender_male' }],
        [{ text: 'အမျိုးသမီး', callback_data: 'gender_female' }],
      ],
    },
  });
});

// Callback query handling
bot.on('callback_query', async (callbackQuery) => {
  const data = callbackQuery.data;
  const userId = callbackQuery.from.id;
  const users = await getUsers();

  if (data.startsWith('gender_')) {
    const gender = data.split('_')[1] === 'male' ? 'အမျိုးသား' : 'အမျိုးသမီး';
    users[userId].gender = gender;
    await updateUsers(users);
    bot.sendMessage(callbackQuery.message.chat.id, `သင်၏ လိင်ကို ${gender} ဟု မှတ်သားထားပါသည်။ အသက်ကို ရိုက်ထည့်ပါ။`, {
      reply_markup: {
        force_reply: true,
      },
    });
  } else if (callbackQuery.data.startsWith('match_')) {
    const matchId = callbackQuery.data.split('_')[1];
    users[userId].match = matchId;
    await updateUsers(users);
    bot.sendMessage(callbackQuery.message.chat.id, 'အချစ်မိတ်ဆက်အတွက် မင်္ဂလာပါ! မင်္ဂလာအချစ်များစွာ ရရှိပါစေ။');
  }
});

// အသက် ထည့်ရန်
bot.on('message', async (msg) => {
  const users = await getUsers();
  const userId = msg.from.id;
  if (users[userId] && !users[userId].age && !msg.text.startsWith('/')) {
    const age = parseInt(msg.text);
    if (!isNaN(age)) {
      users[userId].age = age;
      await updateUsers(users);
      // မိတ်ဆက်ဖို့ သူများကိုရှာမည်
      const allUsers = Object.values(users).filter(u => u.id !== userId && u.gender !== users[userId].gender);
      if (allUsers.length > 0) {
        const matchUser = allUsers[Math.floor(Math.random() * allUsers.length)];
        users[userId].match = matchUser.id;
        await updateUsers(users);
        bot.sendMessage(msg.chat.id, `မင်္ဂလာပါ! သင့်အတွက် မိတ်ဆက်အောင် မျှော်လင့်နေပါသည်။`, {
          reply_markup: {
            inline_keyboard: [
              [{ text: `မိတ်ဆက်ရန် ${matchUser.name}`, callback_data: `match_${matchUser.id}` }],
            ],
          },
        });
      } else {
        bot.sendMessage(msg.chat.id, 'အချိန်ပိုင်းအတွက် မိတ်ဆက်နိုင်သောသူမရှိပါ။ မနက်ဖြန် ပြန်ကြည့်ပါ။');
      }
    } else {
      bot.sendMessage(msg.chat.id, 'ကျေးဇူးပြု၍ အသက်ကို တိတိကျကျ ရိုက်ထည့်ပါ။');
    }
  }
});
