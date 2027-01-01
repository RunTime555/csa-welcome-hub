import { Bot, InlineKeyboard } from 'grammy';

/**
 * Creates and configures the CSA Welcome Event Telegram Bot.
 */
export function createBot({ db, config }) {
  if (!config.botToken || config.botToken === 'your_telegram_bot_token_here') {
    return null;
  }

  const bot = new Bot(config.botToken);

  // In-memory conversation mode per private user: 'question' | 'feedback'
  const userInputMode = new Map();

  async function getSupportGroupId() {
    return (await db.getSetting('support_group_id', '')) || config.supportGroupId || '';
  }

  function formatDisplayName(from) {
    if (!from) return 'Student';
    return [from.first_name, from.last_name].filter(Boolean).join(' ') || from.username || 'Student';
  }

  function buildWelcomeKeyboard() {
    const kb = new InlineKeyboard();
    if (config.miniAppUrl && config.miniAppUrl.startsWith('https://')) {
      kb.webApp('🚀 Open Event Mini App & Vote', config.miniAppUrl).row();
    }
    kb.text('❓ Ask a Question', 'mode:question')
      .text('💬 Send Feedback', 'mode:feedback')
      .row()
      .url('📢 CSA Channel', 'https://t.me/computingfca')
      .url('💻 Meta Codz TG', 'https://t.me/metaCodz')
      .row()
      .url('🔗 Meta Codz LinkedIn', 'https://www.linkedin.com/company/meta-codz');
    return kb;
  }

  async function isGroupAdmin(ctx) {
    if (ctx.from && config.adminIds.has(String(ctx.from.id))) {
      return true;
    }
    if (ctx.message?.sender_chat && ctx.message.sender_chat.id === ctx.chat?.id) {
      return true;
    }
    if (!ctx.chat || !ctx.from) return false;
    try {
      const member = await ctx.api.getChatMember(ctx.chat.id, ctx.from.id);
      return member.status === 'administrator' || member.status === 'creator';
    } catch {
      return false;
    }
  }

  bot.on('my_chat_member', async (ctx) => {
    const chat = ctx.chat;
    const status = ctx.myChatMember?.new_chat_member?.status;
    if (
      (chat.type === 'group' || chat.type === 'supergroup') &&
      (status === 'member' || status === 'administrator')
    ) {
      await ctx.api.sendMessage(
        chat.id,
        [
          '👋 *CSA Welcome Event Bot is ready!*',
          '',
          'To receive student questions & feedback in this group and reply directly to them:',
          '1. An admin should run /setgroup in this chat.',
          '2. Whenever a student asks a question or sends feedback in DM, it will appear here.',
          '3. Any group admin can *reply directly* to that forwarded message, and the bot will deliver the answer back to the student!'
        ].join('\n'),
        { parse_mode: 'Markdown' }
      );
    }
  });

  bot.command('start', async (ctx) => {
    if (ctx.chat.type !== 'private') {
      return ctx.reply(
        '👋 Hi! Use /setgroup to link this group for student Q&A & feedback, or /stats to view live event stats.'
      );
    }

    userInputMode.delete(ctx.from.id);

    const welcomeText = [
      '🎉 *CSA WELCOME EVENT & TECHNOLOGY FESTIVAL*',
      '_Organized by Computing Students Association (CSA) — Bahir Dar University_',
      '_In partnership with Alyah, BITTEC & Meta Codz_',
      '',
      '📅 *Date:* January 1, 2027',
      '📍 *Venue:* Kehas Building',
      '⏰ *Time:* 5:00 – 10:00 Local Time',
      '',
      '💻 Student Project Showcases • 🥽 VR Experience • 🏀 Basketball • 🏓 Table Tennis • 🥤 Cup Games • 📸 Photo Shoots',
      '',
      '👇 *What would you like to do?*',
      '• Tap *Open Event Mini App & Vote* to explore projects & vote for your favorite!',
      '• Tap *Ask a Question* or *Send Feedback* (or simply type your message here) to reach the CSA Event Team directly.'
    ].join('\n');

    await ctx.reply(welcomeText, {
      parse_mode: 'Markdown',
      reply_markup: buildWelcomeKeyboard()
    });
  });

  bot.command('ask', async (ctx) => {
    if (ctx.chat.type !== 'private') return;
    userInputMode.set(ctx.from.id, 'question');
    await ctx.reply(
      '❓ *Ask a Question*\nPlease type your question below (in Amharic or English). Our CSA team will reply right here!',
      { parse_mode: 'Markdown' }
    );
  });

  bot.command('feedback', async (ctx) => {
    if (ctx.chat.type !== 'private') return;
    userInputMode.set(ctx.from.id, 'feedback');
    await ctx.reply(
      '💬 *Send Feedback / Comment*\nShare your thoughts, ideas, or feedback about the CSA Welcome Event below:',
      { parse_mode: 'Markdown' }
    );
  });

  bot.command('admin', async (ctx) => {
    if (ctx.chat.type !== 'private') return;
    if (!config.adminIds.has(String(ctx.from.id))) {
      return ctx.reply('⛔ Admin access required.');
    }
    if (!config.miniAppUrl || !config.miniAppUrl.startsWith('https://')) {
      return ctx.reply('Admin panel is available at /admin on your Mini App host.');
    }
    const adminUrl = `${config.miniAppUrl.replace(/\/+$/, '')}/admin`;
    await ctx.reply('🛡️ *CSA Event Admin Panel*\nTap below to manage projects and voting:', {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard().webApp('🛡️ Open Admin Dashboard', adminUrl)
    });
  });

  bot.callbackQuery('mode:question', async (ctx) => {
    await ctx.answerCallbackQuery();
    userInputMode.set(ctx.from.id, 'question');
    await ctx.reply(
      '❓ *Ask a Question*\nGo ahead and write your question below. An admin will reply directly to you here!',
      { parse_mode: 'Markdown' }
    );
  });

  bot.callbackQuery('mode:feedback', async (ctx) => {
    await ctx.answerCallbackQuery();
    userInputMode.set(ctx.from.id, 'feedback');
    await ctx.reply(
      '💬 *Send Feedback*\nWrite your feedback or suggestion below — the CSA team reads every message!',
      { parse_mode: 'Markdown' }
    );
  });

  bot.command('setgroup', async (ctx) => {
    if (ctx.chat.type !== 'group' && ctx.chat.type !== 'supergroup') {
      return ctx.reply(
        'ℹ️ Please run /setgroup inside the Telegram group where admins will answer student messages.'
      );
    }

    const admin = await isGroupAdmin(ctx);
    if (!admin) {
      return ctx.reply('⛔ Only group admins can link this group.');
    }

    await db.setSetting('support_group_id', String(ctx.chat.id));
    await ctx.reply(
      '✅ *Support Group Linked!*\nStudent questions and feedback sent to the bot will be forwarded here. Reply directly to any forwarded message to send your response to the student.',
      { parse_mode: 'Markdown' }
    );
  });

  bot.command('stats', async (ctx) => {
    const isPrivateAdmin = ctx.chat.type === 'private' && config.adminIds.has(String(ctx.from.id));
    const isGrpAdmin =
      (ctx.chat.type === 'group' || ctx.chat.type === 'supergroup') && (await isGroupAdmin(ctx));
    if (!isPrivateAdmin && !isGrpAdmin) {
      return ctx.reply('⛔ Admin access required to view event statistics.');
    }

    const s = await db.getStats();
    const lines = [
      '📊 *CSA Welcome Event Live Stats*',
      `• Projects Registered: *${s.projectsCount}* (Next code: #${s.nextProjectCode})`,
      `• Total Student Votes: *${s.votesCount}*`,
      `• Voting Status: *${s.votingOpen ? 'OPEN' : 'CLOSED'}*`,
      `• Student Inquiries: *${s.inquiriesTotal}* (${s.inquiriesAnswered} answered, ${s.inquiriesPending} pending)`,
      `• Linked Support Group: ${s.supportGroupId ? `\`${s.supportGroupId}\`` : '_Not set yet (run /setgroup in group)_'}`
    ];
    await ctx.reply(lines.join('\n'), { parse_mode: 'Markdown' });
  });

  bot.on('message', async (ctx) => {
    if (ctx.chat.type === 'group' || ctx.chat.type === 'supergroup') {
      const replyTarget = ctx.message.reply_to_message;
      if (!replyTarget || replyTarget.from?.id !== ctx.me.id) {
        return;
      }

      const inquiry = await db.findInquiryByGroupMessage(ctx.chat.id, replyTarget.message_id);
      if (!inquiry) {
        return;
      }

      const admin = await isGroupAdmin(ctx);
      if (!admin) {
        return ctx.reply('⛔ Only group admins can reply to student inquiries.', {
          reply_parameters: { message_id: ctx.message.message_id }
        });
      }

      const replyText = ctx.message.text || ctx.message.caption || '';
      const adminName = formatDisplayName(ctx.from);

      try {
        if (ctx.message.photo && ctx.message.photo.length > 0) {
          const largest = ctx.message.photo[ctx.message.photo.length - 1];
          await ctx.api.sendPhoto(inquiry.student_telegram_id, largest.file_id, {
            caption: `💬 *Reply from CSA Event Team:*\n\n${replyText}`,
            parse_mode: 'Markdown'
          });
        } else if (replyText) {
          await ctx.api.sendMessage(
            inquiry.student_telegram_id,
            `💬 *Reply from CSA Event Team:*\n\n${replyText}`,
            { parse_mode: 'Markdown' }
          );
        } else {
          await ctx.api.sendMessage(
            inquiry.student_telegram_id,
            '💬 *Reply from CSA Event Team:*',
            { parse_mode: 'Markdown' }
          );
          await ctx.api.copyMessage(inquiry.student_telegram_id, ctx.chat.id, ctx.message.message_id);
        }

        await db.markInquiryReplied(inquiry.id, replyText || '[Media Reply]', adminName);
        await ctx.reply(`✅ Reply delivered to ${inquiry.student_name || 'the student'}.`, {
          reply_parameters: { message_id: ctx.message.message_id }
        });
      } catch (err) {
        await ctx.reply(`⚠️ Could not deliver reply to student: ${err.message}`, {
          reply_parameters: { message_id: ctx.message.message_id }
        });
      }
      return;
    }

    if (ctx.chat.type === 'private') {
      const text = ctx.message.text || ctx.message.caption || '';
      if (!text.trim() && !ctx.message.photo && !ctx.message.voice && !ctx.message.document) {
        return ctx.reply('Please send a text message or photo with your question or feedback.');
      }

      const kind = userInputMode.get(ctx.from.id) || 'question';
      userInputMode.delete(ctx.from.id);

      const studentName = formatDisplayName(ctx.from);
      const studentUsername = ctx.from.username ? `@${ctx.from.username}` : 'No username';
      const displayContent = text.trim() || '[Media attachment]';

      const inquiry = await db.createInquiry({
        studentTelegramId: ctx.from.id,
        studentName,
        studentUsername: ctx.from.username || '',
        kind,
        messageText: displayContent,
        studentMessageId: ctx.message.message_id
      });

      const supportGroupId = await getSupportGroupId();
      if (supportGroupId) {
        const badge = kind === 'feedback' ? '💬 New Student Feedback' : '❓ New Student Question';
        const header = [
          `*${badge}* (#${inquiry.id})`,
          `👤 *From:* ${studentName} (${studentUsername})`,
          `🆔 *User ID:* \`${ctx.from.id}\``,
          '',
          `📝 *Message:*`,
          displayContent,
          '',
          '_↩️ Reply directly to this message to answer the student._'
        ].join('\n');

        try {
          let sent;
          if (ctx.message.photo && ctx.message.photo.length > 0) {
            const largest = ctx.message.photo[ctx.message.photo.length - 1];
            sent = await ctx.api.sendPhoto(supportGroupId, largest.file_id, {
              caption: header,
              parse_mode: 'Markdown'
            });
          } else {
            sent = await ctx.api.sendMessage(supportGroupId, header, {
              parse_mode: 'Markdown'
            });
          }
          await db.attachGroupMessage(inquiry.id, supportGroupId, sent.message_id);
        } catch (err) {
          console.error('Failed to forward inquiry to support group:', err.message);
        }
      }

      const label = kind === 'feedback' ? 'feedback' : 'question';
      await ctx.reply(
        `✅ Thank you, ${studentName}! Your ${label} (#${inquiry.id}) has been sent to the CSA Event Team. When an admin replies, you'll receive their response right here.`,
        {
          reply_markup: new InlineKeyboard()
            .text('❓ Ask Another Question', 'mode:question')
            .text('💬 Send Feedback', 'mode:feedback')
        }
      );
    }
  });

  bot.catch((err) => {
    console.error('Telegram Bot Error:', err.error || err);
  });

  return bot;
}
