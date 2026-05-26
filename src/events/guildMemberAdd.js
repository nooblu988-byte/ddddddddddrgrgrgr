const { EmbedBuilder } = require("discord.js");

function safeFormat(text, placeholders) {
  if (!text) return "";
  return text.replace(/\{(\w+)\}/gi, (_, key) => {
    return String(placeholders[key.toLowerCase()] ?? `{${key}}`);
  });
}

function buildDefaultDesc() {
  return `🦋 Welcome {user_mention} to the **{server_name}** Discord Server! 🦋\n\n` +
    `💖 Where friendships stay forever & vibes never end 💖\n\n` +
    `➢ 📖 READ → Rulebook\n` +
    `➢ 💬 ENJOY → Chat\n` +
    `➢ 🖼️ IMAGE → Media\n\n` +
    `❤️ Have Fun Here ❤️`;
}

function truncate(str, maxLen) {
  if (!str) return "";
  if (str.length <= maxLen) return str;
  return str.substring(0, maxLen - 3) + "...";
}

async function sendWelcomeEmbed(member, welcomeChannel, cfg) {
  const guild = member.guild;

  const placeholders = {
    user: `<@${member.id}>`,
    user_mention: `<@${member.id}>`,
    user_avatar: member.user.displayAvatarURL({ dynamic: true }),
    user_name: member.user.username,
    user_id: member.id,
    user_nick: member.displayName,
    user_createdate: member.user.createdAt.toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" }),
    server_name: guild.name,
    server_id: guild.id,
    server_membercount: guild.memberCount,
    server_icon: guild.iconURL({ dynamic: true }) ?? "https://cdn.discordapp.com/embed/avatars/0.png"
  };

  let content = cfg.message ? safeFormat(cfg.message, placeholders) : "";

  let description = cfg.description || buildDefaultDesc();
  description = safeFormat(description, placeholders);
  description = truncate(description, 4096);

  const embed = new EmbedBuilder()
    .setDescription(description)
    .setColor(cfg.color ? parseInt(cfg.color.replace('#', ''), 16) : 0xE6E6FA)
    .setTimestamp()
    .setFooter({ 
      text: `Member #${guild.memberCount} | User ID: ${member.id}`, 
      iconURL: guild.iconURL({ dynamic: true }) ?? undefined 
    });

  let title = cfg.title ? safeFormat(cfg.title, placeholders) : "";
  if (title && title.trim().length > 0) {
    title = truncate(title, 256);
    embed.setTitle(title);
  }

  if (cfg.bannerUrl) {
    embed.setImage(cfg.bannerUrl);
  }

  embed.setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }));

  await welcomeChannel.send({ content: content || undefined, embeds: [embed] });
}

module.exports = (client) => {
  client.on("guildMemberAdd", async (member) => {
    const guild = member.guild;

    // ── NEW WELCOME SYSTEM (runs FIRST) ──
    const welcomeKey = `welcome_cfg_${guild.id}`;
    const welcomeCfg = client.lmdbGet(welcomeKey);

    let welcomeSent = false;

    if (welcomeCfg && welcomeCfg.channelId && welcomeCfg.enabled !== false) {
      const welcomeChannel = guild.channels.cache.get(welcomeCfg.channelId);
      if (welcomeChannel) {
        try {
          await sendWelcomeEmbed(member, welcomeChannel, welcomeCfg);
          console.log(`[Welcome] Auto-welcome sent for ${member.user.tag} in ${guild.name}`);
          welcomeSent = true;
        } catch (err) {
          console.error("[Welcome Auto Error]", err.message);
        }
      } else {
        console.error(`[Welcome] Channel ${welcomeCfg.channelId} not found in ${guild.name}`);
      }
    }

    // ── OLD GREET SYSTEM (only if new welcome did NOT run) ──
    if (welcomeSent) {
      console.log(`[Welcome] Skipping old greet system for ${member.user.tag} (new welcome already sent)`);
      return;
    }

    // Check old greet system
    try {
      const guildKey = `greet_${guild.id}`;
      const config = await client.db.get(guildKey);
      if (!config || !config.channelId) return;

      const greetChannel = guild.channels.cache.get(config.channelId);
      if (!greetChannel) return;

      const placeholders = {
        user: `<@${member.id}>`,
        user_avatar: member.user.displayAvatarURL({ dynamic: true }),
        user_name: member.user.username,
        user_id: member.id,
        user_nick: member.displayName,
        user_joindate: member.joinedAt
          ? member.joinedAt.toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" })
          : "Unknown",
        user_createdate: member.user.createdAt.toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" }),
        server_name: guild.name,
        server_id: guild.id,
        server_membercount: guild.memberCount,
        server_icon: guild.iconURL({ dynamic: true }) ?? "https://cdn.discordapp.com/embed/avatars/0.png"
      };

      let sent;

      if (config.type === "embed") {
        const ed = config.embedData;

        const embed = new EmbedBuilder()
          .setTitle(safeFormat(ed.title, placeholders) || null)
          .setDescription(safeFormat(ed.description, placeholders) || null)
          .setColor(ed.color ?? 0xE6E6FA)
          .setTimestamp();

        if (ed.footer_text) {
          embed.setFooter({
            text: safeFormat(ed.footer_text, placeholders),
            iconURL: safeFormat(ed.footer_icon, placeholders) || undefined
          });
        }
        if (ed.author_name) {
          embed.setAuthor({
            name: safeFormat(ed.author_name, placeholders),
            iconURL: safeFormat(ed.author_icon, placeholders) || undefined
          });
        }
        if (ed.thumbnail) embed.setThumbnail(safeFormat(ed.thumbnail, placeholders));
        if (ed.image) embed.setImage(safeFormat(ed.image, placeholders));

        const content = ed.message ? safeFormat(ed.message, placeholders) : undefined;
        sent = await greetChannel.send({ content, embeds: [embed] }).catch(() => null);
      }

      if (sent && config.autoDelete) {
        setTimeout(() => sent.delete().catch(() => {}), config.autoDelete * 1000);
      }
    } catch (err) {
      console.error("[Old Greet Error]", err.message);
    }
  });
};
