 const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, AttachmentBuilder, Events } = require('discord.js');

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.DirectMessages, GatewayIntentBits.GuildMembers] });
const STORE_NAME = 'B7 STORE';
const ticketData = new Map();

// إعدادات الخط التلقائي، رتبة السبورت، ورتبة الدخول
const AUTO_LINE_CHANNELS = ['1549803481521721354', '1443655033609781431'];
const SUPPORT_ROLE_ID = '1579889205289426964';
const AUTO_ROLE_ID = '1476085821168816334';

client.once(Events.ClientReady, () => console.log('✅ البوت يعمل أونلاين: ' + client.user.tag));

// إعطاء رتبة تلقائية عند دخول عضو جديد للسيرفر
client.on(Events.GuildMemberAdd, async (member) => {
  if (member.user.bot) return;
  await member.roles.add(AUTO_ROLE_ID).catch(() => {});
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  if (AUTO_LINE_CHANNELS.includes(message.channel.id)) {
    await message.channel.send({ files: ['./IMG_8051.jpeg'] }).catch(() => {});
  }

  if (message.content === 'تكت') {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply('❌ للإدارة فقط.');
    const embed = new EmbedBuilder().setColor('#7C3AED').setTitle('🎧 مركز الدعم — ' + STORE_NAME).setDescription('❗ **مرحباً بك في مركز الدعم**، اختر القسم المناسب من القائمة بالأسفل ووضح تفاصيل طلبك وسيتم خدمتك بأسرع وقت.\n\n⚠️ **ملاحظة:** سيتم إنشاء روم خاص بينك وبين الإدارة.');
    const menu = new StringSelectMenuBuilder().setCustomId('ticket_category_select').setPlaceholder('اختر القسم المناسب...').addOptions([
      { label: 'تكت شراء', description: 'لشراء المنتجات والخدمات', value: 'buy', emoji: '🎫' },
      { label: 'الدعم الفني', description: 'للمساعدة والاستفسارات العامة', value: 'support', emoji: '👨‍💻' },
      { label: 'طلب وسيط', description: 'لطلبات الوساطة المضمونة', value: 'mediator', emoji: '⚖️' },
      { label: 'شكوى', description: 'لتقديم شكوى أو بلاغ', value: 'complaint', emoji: '⚠️' },
      { label: 'استلام طلبك', description: 'لاستلام طلباتك الجاهزة', value: 'receive_order', emoji: '📦' },
      { label: 'استلام جائزه', description: 'لاستلام الجوائز والمسابقات', value: 'receive_prize', emoji: '🏆' }
    ]);
    await message.channel.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)] });
    await message.delete().catch(() => {});
  }

  if (message.content === 'فصل') {
    const setupEmbed = new EmbedBuilder().setColor('#00a896').setTitle('✂️ فصل الحسابات').setDescription('**☑️ طريقة الاستخدام**\n• اضغط **فصل الحساب** تحت\n• الصق الحسابات (كل حساب بسطر user:pass)\n• يوصلك بالخاص مع أزرار النسخ السريع');
    await message.channel.send({ embeds: [setupEmbed], components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('open_split_modal').setLabel('فصل الحساب ✂️').setStyle(ButtonStyle.Success))] });
    await message.delete().catch(() => {});
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    const isAdmin = interaction.member?.permissions?.has(PermissionFlagsBits.Administrator) || interaction.member?.roles?.cache?.has(SUPPORT_ROLE_ID);

    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_category_select') {
      const modal = new ModalBuilder().setCustomId('open_ticket_modal_' + interaction.values[0]).setTitle('فتح التذكرة 🛍️');
      modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('ticket_details').setLabel('❓ اكتب تفاصيل طلبك').setStyle(TextInputStyle.Paragraph).setMaxLength(1000).setRequired(true)));
      return await interaction.showModal(modal);
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith('open_ticket_modal_')) {
      const categoryKey = interaction.customId.replace('open_ticket_modal_', '');
      const details = interaction.fields.getTextInputValue('ticket_details');
      const names = { buy: 'شراء', support: 'دعم-فني', mediator: 'وسيط', complaint: 'شكوى', receive_order: 'استلام-طلب', receive_prize: 'استلام-جائزة' };
      const sectionName = names[categoryKey] || 'تذكرة';
      const displayType = sectionName.replace('-', ' ');

      await interaction.deferReply({ ephemeral: true });
      const channel = await interaction.guild.channels.create({
        name: sectionName + '-' + interaction.user.username,
        type: ChannelType.GuildText,
        topic: interaction.user.id,
        permissionOverwrites: [
          { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
          { id: SUPPORT_ROLE_ID, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] }
        ]
      });

      const nowSec = Math.floor(Date.now() / 1000);
      ticketData.set(channel.id, { ownerId: interaction.user.id, type: displayType, details, openSec: nowSec, staffId: null, mainMsgId: null });

      const ticketEmbed = new EmbedBuilder().setColor('#7C3AED').setTitle('🚩 ' + displayType).setThumbnail(interaction.user.displayAvatarURL()).setDescription('أهلاً ' + interaction.user + ' 👋 – تذكرتك وصلت للفريق، وبيستلمها أحد الإداريين قريب.\n\n👤 **صاحب التذكرة —** ' + interaction.user + '\n🏷️ **النوع —** ' + displayType + '\n🕒 **وقت الفتح —** <t:' + nowSec + ':F>\n\n📋 **موضوع الطلب**\n> ' + details + '\n\n**عشان نخدمك أسرع**\n• تقدر تكتب وترسل الصور والأدلة هنا مباشرة بدون ما تنتظر الاستلام\n• جهّز أي صور أو تفاصيل تفيد طلبك\n• لا تفتح أكثر من تذكرة لنفس الطلب');

      const row1 = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_lock_ticket').setLabel('قفل التكت 🔒').setStyle(ButtonStyle.Secondary), new ButtonBuilder().setCustomId('btn_claim_ticket').setLabel('استلام التكت 📥').setStyle(ButtonStyle.Secondary));
      const row2 = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_remove_member').setLabel('شيل عضو 👤').setStyle(ButtonStyle.Secondary), new ButtonBuilder().setCustomId('btn_add_member').setLabel('اضافة عضو ➕').setStyle(ButtonStyle.Secondary));
      const row3 = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_summon_member').setLabel('استدعاء عضو 📢').setStyle(ButtonStyle.Primary));
      const row4 = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_rename_ticket').setLabel('تغيير اسم التكت ✏️').setStyle(ButtonStyle.Secondary));
      const row5 = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('btn_delete_ticket').setLabel('حذف التكت نهائي 🗑️').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('btn_send_rating').setLabel('ارسال تقييم ⭐').setStyle(ButtonStyle.Success));
      const actionsMenu = new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ticket_admin_menu').setPlaceholder('🎁 تعويض شخص وإجراءات').addOptions([
        { label: 'تعويض شخص', value: 'compensate', emoji: '🎁' }, { label: 'استعراض المعلومات', value: 'view_info', emoji: '🔍' }, { label: 'ارسال رسالة', value: 'send_dm', emoji: '✉️' },
        { label: 'اعطاء رتبة', value: 'give_role', emoji: '🏷️' }, { label: 'تغيير اسم التكت', value: 'rename_menu', emoji: '✏️' }, { label: 'سحب مخزون (للمالك)', value: 'pull_stock', emoji: '⬆️' }
      ]));

      const mainMsg = await channel.send({ content: interaction.user + ' | <@&' + SUPPORT_ROLE_ID + '> | **' + STORE_NAME + '**', embeds: [ticketEmbed], components: [row1, row2, row3, row4, row5] });

      const currentData = ticketData.get(channel.id);
      if (currentData) {
        currentData.mainMsgId = mainMsg.id;
        ticketData.set(channel.id, currentData);
      }

      await channel.send({ components: [actionsMenu] });
      return await interaction.editReply({ content: '✅ تم فتح تذكرتك: ' + channel });
    }
    if (interaction.isButton()) {
      const ownerId = interaction.channel.topic;

      if (interaction.customId === 'open_split_modal') {
        const modal = new ModalBuilder().setCustomId('split_accounts_modal').setTitle('✂️ فصل الحسابات');
        modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('accounts_input').setLabel('الصق الحسابات (user:pass)').setStyle(TextInputStyle.Paragraph).setRequired(true)));
        return await interaction.showModal(modal);
      }
      if (interaction.customId.startsWith('copy_u_')) return await interaction.reply({ content: interaction.customId.replace('copy_u_', ''), ephemeral: true });
      if (interaction.customId.startsWith('copy_p_')) return await interaction.reply({ content: interaction.customId.replace('copy_p_', ''), ephemeral: true });

      if (interaction.customId.startsWith('rate_star_')) {
        if (interaction.user.id !== ownerId) return interaction.reply({ content: '❌ التقييم مخصص لصاحب التذكرة فقط.', ephemeral: true });
        const stars = Number(interaction.customId.replace('rate_star_', ''));
        if (stars <= 3) {
          const modal = new ModalBuilder().setCustomId('rate_reason_' + stars).setTitle('تقييم ' + stars + ' نجوم');
          modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('reason').setLabel('اكتب سبب التقييم لتحسين خدمتنا').setStyle(TextInputStyle.Paragraph).setRequired(true)));
          return await interaction.showModal(modal);
        }
        const thanksEmbed = new EmbedBuilder().setColor('#7C3AED').setTitle('💜 شكراً على تقييمك').setDescription(interaction.user + '\n\nوصل تقييمك **' + '★'.repeat(stars) + '** وبنستفيد منه لتحسين الخدمة.').setTimestamp();
        return await interaction.update({ content: '', embeds: [thanksEmbed], components: [] });
      }

      if (!isAdmin) return interaction.reply({ content: '❌ هذه الأزرار مخصصة للإدارة فقط.', ephemeral: true });

      // 1. استلام التكت لأول مرة
      if (interaction.customId === 'btn_claim_ticket') {
        const claimSec = Math.floor(Date.now() / 1000);
        const info = ticketData.get(interaction.channel.id) || { ownerId, type: 'تذكرة', details: '—', openSec: claimSec, mainMsgId: interaction.message.id };
        info.staffId = interaction.user.id;
        info.mainMsgId = interaction.message.id;
        ticketData.set(interaction.channel.id, info);
        const secondsElapsed = Math.max(1, claimSec - info.openSec);

        const editedEmbed = new EmbedBuilder().setColor('#7C3AED').setTitle('🚩 ' + info.type).setThumbnail(interaction.user.displayAvatarURL()).setDescription('أهلاً <@' + info.ownerId + '> 👋 – تذكرتك وصلت للفريق، وبيستلمها أحد الإداريين قريب.\n\n👤 **صاحب التذكرة —** <@' + info.ownerId + '>\n🏷️ **النوع —** ' + info.type + '\n🕒 **وقت الفتح —** <t:' + info.openSec + ':F>\n✅ **المستلم —** ' + interaction.user + ' • <t:' + claimSec + ':R>\n\n📋 **موضوع الطلب**\n> ' + info.details + '\n\n**عشان نخدمك أسرع**\n• تقدر تكتب وترسل الصور والأدلة هنا مباشرة بدون ما تنتظر الاستلام\n• جهّز أي صور أو تفاصيل تفيد طلبك\n• لا تفتح أكثر من تذكرة لنفس الطلب');

        const updatedRow1 = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('btn_lock_ticket').setLabel('قفل التكت 🔒').setStyle(ButtonStyle.Secondary),
          new ButtonBuilder().setCustomId('btn_request_transfer').setLabel('طلب تحويل الاستلام 🔄').setStyle(ButtonStyle.Secondary)
        );
        const oldRows = interaction.message.components.slice(1);
        await interaction.message.edit({ embeds: [editedEmbed], components: [updatedRow1, ...oldRows] }).catch(() => {});

        const claimNotice = new EmbedBuilder().setColor('#7C3AED').setTitle('📥 تم استلام تذكرتك').setThumbnail(interaction.user.displayAvatarURL()).setDescription(interaction.user + ' بيتابع معك الحين – تقدر تكتب وترسل صور.\n🕒 **وقت الاستجابة:** ' + secondsElapsed + ' ثانية');
        return await interaction.reply({ content: ownerId ? '<@' + ownerId + '>' : '', embeds: [claimNotice] });
      }

      // 2. طلب تحويل الاستلام
      if (interaction.customId === 'btn_request_transfer') {
        const info = ticketData.get(interaction.channel.id);
        if (!info || !info.staffId) {
          return interaction.reply({ content: '⚠️ التكت غير مستلم حالياً.', ephemeral: true });
        }

        if (interaction.user.id === info.staffId) {
          return interaction.reply({ content: '⚠️ أنت مستلم التكت بالفعل!', ephemeral: true });
        }

        const transferEmbed = new EmbedBuilder()
          .setColor('#7C3AED')
          .setTitle('🔄 طلب تحويل استلام التكت')
          .setDescription(
            'تم طلب تحويل استلام التكت.\n\n' +
            '👤 **طالب التحويل:** ' + interaction.user + '\n' +
            '🎯 **المستلم الحالي:** <@' + info.staffId + '>'
          )
          .setTimestamp();

        const acceptRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('btn_accept_transfer_' + interaction.user.id)
            .setLabel('قبول طلب التحويل')
            .setStyle(ButtonStyle.Secondary)
        );

        return await interaction.reply({
          content: interaction.user + ' <@' + info.staffId + '>',
          embeds: [transferEmbed],
          components: [acceptRow]
        });
      }

      // 3. قبول طلب التحويل (للمستلم الحالي فقط)
      if (interaction.customId.startsWith('btn_accept_transfer_')) {
        const info = ticketData.get(interaction.channel.id);
        if (!info || !info.staffId) {
          return interaction.reply({ content: '⚠️ تعذر العثور على بيانات التكت.', ephemeral: true });
        }

        if (interaction.user.id !== info.staffId) {
          return interaction.reply({ content: '❌ فقط المستلم الحالي للتكت يمكنه قبول طلب التحويل.', ephemeral: true });
        }

        const newStaffId = interaction.customId.replace('btn_accept_transfer_', '');
        const transferSec = Math.floor(Date.now() / 1000);
        info.staffId = newStaffId;
        ticketData.set(interaction.channel.id, info);

        const disabledRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('transfer_accepted_done')
            .setLabel('تم قبول طلب التحويل ✅')
            .setStyle(ButtonStyle.Success)
            .setDisabled(true)
        );
        await interaction.update({ components: [disabledRow] });

        if (info.mainMsgId) {
          const mainMsg = await interaction.channel.messages.fetch(info.mainMsgId).catch(() => null);
          const newStaffMember = await interaction.guild.members.fetch(newStaffId).catch(() => null);
          if (mainMsg && newStaffMember) {
            const updatedMainEmbed = new EmbedBuilder()
              .setColor('#7C3AED')
              .setTitle('🚩 ' + info.type)
              .setThumbnail(newStaffMember.user.displayAvatarURL())
              .setDescription('أهلاً <@' + info.ownerId + '> 👋 – تذكرتك وصلت للفريق، وبيستلمها أحد الإداريين قريب.\n\n👤 **صاحب التذكرة —** <@' + info.ownerId + '>\n🏷️ **النوع —** ' + info.type + '\n🕒 **وقت الفتح —** <t:' + info.openSec + ':F>\n✅ **المستلم —** <@' + newStaffId + '> • <t:' + transferSec + ':R>\n\n📋 **موضوع الطلب**\n> ' + info.details + '\n\n**عشان نخدمك أسرع**\n• تقدر تكتب وترسل الصور والأدلة هنا مباشرة بدون ما تنتظر الاستلام\n• جهّز أي صور أو تفاصيل تفيد طلبك\n• لا تفتح أكثر من تذكرة لنفس الطلب');
            await mainMsg.edit({ embeds: [updatedMainEmbed] }).catch(() => {});
          }
        }

        return await interaction.followUp({
          content: '✅ تم تحويل استلام التكت بنجاح إلى <@' + newStaffId + '> بواسطة ' + interaction.user + '.'
        });
      }
      if (interaction.customId === 'btn_lock_ticket') {
        if (ownerId) await interaction.channel.permissionOverwrites.edit(ownerId, { ViewChannel: true, SendMessages: false }).catch(() => {});
        return await interaction.reply('🔒 تم قفل التكت ومنع صاحب التذكرة من الكتابة بواسطة ' + interaction.user + '.');
      }

      if (interaction.customId === 'btn_summon_member') {
        if (ownerId) {
          const user = await client.users.fetch(ownerId).catch(() => null);
          if (user) await user.send('📢 تم استدعاؤك في تذكرتك: ' + interaction.channel).catch(() => {});
          return await interaction.reply('📢 تم استدعاء <@' + ownerId + '> بالخاص!');
        }
        return await interaction.reply({ content: '⚠️ لم يتم العثور على العضو.', ephemeral: true });
      }

      if (interaction.customId === 'btn_send_rating') {
        const info = ticketData.get(interaction.channel.id);
        const staffMention = info && info.staffId ? '<@' + info.staffId + '>' : '' + interaction.user;
        const rateEmbed = new EmbedBuilder().setColor('#7C3AED').setTitle('★ قيّم خدمتنا').setDescription((ownerId ? '<@' + ownerId + '>\n\n' : '') + 'رأيك يهمنا! كيف كانت تجربتك في تذكرة ' + (info ? info.type : 'الدعم') + '؟\n👤 **اللي خدمك:** ' + staffMention + '\n\n🔴 **1-3** تحتاج تكتب السبب\n🟢 **4-5** السبب اختياري').setFooter({ text: STORE_NAME }).setTimestamp();
        const r1 = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('rate_star_1').setLabel('★ 1').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('rate_star_2').setLabel('★ 2').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId('rate_star_3').setLabel('★ 3').setStyle(ButtonStyle.Secondary), new ButtonBuilder().setCustomId('rate_star_4').setLabel('★ 4').setStyle(ButtonStyle.Success));
        const r2 = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('rate_star_5').setLabel('★ 5').setStyle(ButtonStyle.Success));
        return await interaction.reply({ embeds: [rateEmbed], components: [r1, r2] });
      }

      if (interaction.customId === 'btn_delete_ticket') {
        await interaction.reply('🗑️ جاري حفظ السجل وحذف التكت خلال 5 ثوانٍ...');
        const messages = await interaction.channel.messages.fetch({ limit: 50 }).catch(() => null);
        if (messages && ownerId) {
          const logText = messages.reverse().map(m => m.author.tag + ': ' + m.content).join('\n');
          const file = new AttachmentBuilder(Buffer.from('سجل: ' + interaction.channel.name + '\n\n' + logText, 'utf-8'), { name: 'ticket-log.txt' });
          const owner = await client.users.fetch(ownerId).catch(() => null);
          if (owner) await owner.send({ content: '🔒 تم إغلاق تذكرتك (**' + interaction.channel.name + '**):', files: [file] }).catch(() => {});
        }
        return setTimeout(() => interaction.channel.delete().catch(() => {}), 5000);
      }

      if (['btn_rename_ticket', 'btn_add_member', 'btn_remove_member'].includes(interaction.customId)) {
        const titles = { btn_rename_ticket: 'تغيير اسم التكت', btn_add_member: 'إضافة عضو (الآيدي)', btn_remove_member: 'إزالة عضو (الآيدي)' };
        const modal = new ModalBuilder().setCustomId('modal_' + interaction.customId).setTitle(titles[interaction.customId]);
        modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('val').setLabel('أدخل القيمة هنا').setStyle(TextInputStyle.Short).setRequired(true)));
        return await interaction.showModal(modal);
      }
    }

    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_admin_menu') {
      if (!isAdmin) return interaction.reply({ content: '❌ هذه القائمة مخصصة للإدارة فقط.', ephemeral: true });
      const action = interaction.values[0];
      const ownerId = interaction.channel.topic;
      if (action === 'view_info') {
        const member = ownerId ? await interaction.guild.members.fetch(ownerId).catch(() => null) : null;
        if (!member) return interaction.reply({ content: '⚠️ تعذر جلب المعلومات.', ephemeral: true });
        return await interaction.reply({ embeds: [new EmbedBuilder().setColor('#7C3AED').setTitle('🔍 استعراض المعلومات').addFields({ name: 'العضو', value: member.user.tag, inline: true }, { name: 'الآيدي', value: member.id, inline: true })], ephemeral: true });
      }
      if (action === 'pull_stock') return await interaction.reply({ content: interaction.user.id === interaction.guild.ownerId ? '⬆️ تم تفعيل سحب المخزون.' : '❌ للمالك فقط.', ephemeral: true });
      const modals = { compensate: ['modal_compensate', '🎁 تعويض شخص', 'تفاصيل التعويض', TextInputStyle.Paragraph], send_dm: ['modal_send_dm', '✉️ ارسال رسالة', 'اكتب الرسالة', TextInputStyle.Paragraph], rename_menu: ['modal_btn_rename_ticket', 'تغيير اسم التكت', 'الاسم الجديد', TextInputStyle.Short], give_role: ['modal_give_role', 'إعطاء رتبة', 'آيدي الرتبة', TextInputStyle.Short] };
      if (modals[action]) {
        const [id, title, label, style] = modals[action];
        return await interaction.showModal(new ModalBuilder().setCustomId(id).setTitle(title).addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('val').setLabel(label).setStyle(style).setRequired(true))));
      }
    }

    if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith('rate_reason_')) {
        const stars = Number(interaction.customId.replace('rate_reason_', ''));
        const reason = interaction.fields.getTextInputValue('reason');
        const thanksEmbed = new EmbedBuilder().setColor('#7C3AED').setTitle('💜 شكراً على تقييمك').setDescription(interaction.user + '\n\nوصل تقييمك **' + '★'.repeat(stars) + '** وبنستفيد منه لتحسين الخدمة.\n📝 **السبب:** ' + reason).setTimestamp();
        return await interaction.update({ content: '', embeds: [thanksEmbed], components: [] });
      }

      if (interaction.customId === 'split_accounts_modal') {
        const lines = interaction.fields.getTextInputValue('accounts_input').split('\n').map(l => l.trim()).filter(l => l.includes(':'));
        if (!lines.length) return await interaction.reply({ content: '❌ تأكد من صيغة user:pass.', ephemeral: true });
        await interaction.deferReply({ ephemeral: true });
        let count = 0;
        for (const line of lines) {
          const idx = line.indexOf(':'), user = line.substring(0, idx).trim(), pass = line.substring(idx + 1).trim();
          if (!user || !pass) continue;
          const btns = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('copy_u_' + user.slice(0, 80)).setLabel('الاسم 👤').setStyle(ButtonStyle.Secondary), new ButtonBuilder().setCustomId('copy_p_' + pass.slice(0, 80)).setLabel('الباسورد 🔑').setStyle(ButtonStyle.Secondary));
          await interaction.user.send({ embeds: [new EmbedBuilder().setColor('#00a896').setTitle('✅ تم فصل حسابك').addFields({ name: '👤 الاسم', value: user }, { name: '🔑 الباسورد', value: pass })], components: [btns] });
          count++;
        }
        return await interaction.editReply({ content: '✅ تم فصل **' + count + '** حساب وإرسالها لك بالخاص.' });
      }

      if (interaction.customId.startsWith('modal_')) {
        if (!isAdmin) return interaction.reply({ content: '❌ للإدارة فقط.', ephemeral: true });
        const val = interaction.fields.getTextInputValue('val').trim(), ownerId = interaction.channel.topic;
        if (interaction.customId === 'modal_btn_rename_ticket') { await interaction.channel.setName(val).catch(() => {}); return await interaction.reply({ content: '✅ تم التغيير إلى: **' + val + '**', ephemeral: true }); }
        if (interaction.customId === 'modal_btn_add_member') { await interaction.channel.permissionOverwrites.edit(val, { ViewChannel: true, SendMessages: true }).catch(() => {}); return await interaction.reply('➕ تمت إضافة <@' + val + '>.'); }
        if (interaction.customId === 'modal_btn_remove_member') { await interaction.channel.permissionOverwrites.delete(val).catch(() => {}); return await interaction.reply('➖ تمت إزالة <@' + val + '>.'); }
        if (interaction.customId === 'modal_give_role') {
          const member = ownerId ? await interaction.guild.members.fetch(ownerId).catch(() => null) : null;
          if (member) { await member.roles.add(val).catch(() => {}); return await interaction.reply('🏷️ تم إعطاء الرتبة للعضو ' + member + '.'); }
          return await interaction.reply({ content: '⚠️ تعذر إعطاء الرتبة.', ephemeral: true });
        }
        if (interaction.customId === 'modal_compensate') return await interaction.reply({ content: ownerId ? '<@' + ownerId + '>' : '', embeds: [new EmbedBuilder().setColor('#2ECC71').setTitle('🎁 تم اعتماد تعويض').setDescription('بواسطة: ' + interaction.user + '\n' + val)] });
        if (interaction.customId === 'modal_send_dm') {
          const user = ownerId ? await client.users.fetch(ownerId).catch(() => null) : null;
          if (user) { await user.send('✉️ **رسالة من الإدارة:**\n' + val).catch(() => {}); return await interaction.reply({ content: '✅ تم الإرسال.', ephemeral: true }); }
          return await interaction.reply({ content: '⚠️ تعذر الإرسال.', ephemeral: true });
        }
      }
    }
  } catch (err) { console.error(err); }
});

client.login(process.env.TOKEN || process.env.DISCORD_TOKEN || process.env.BOT_TOKEN);
