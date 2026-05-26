const { PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");

module.exports = {
 name: "lockrole",
 aliases: ["lr", "rolelock"],
 description: "Lock a role so no one can assign or remove it",
 category: "owner",
 cooldown: 3,
 run: async (client, message, args, prefix) => {

 const errorContainer = (text) => {
 const container = new ContainerBuilder()
 .addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
 return { components: [container], flags: MessageFlags.IsComponentsV2 };
 };

 const successContainer = (text) => {
 const container = new ContainerBuilder()
 .addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
 return { components: [container], flags: MessageFlags.IsComponentsV2 };
 };

 // ═══════════════════════════════════════════════════════════════
 // 🔥 UPDATED PERMISSION CHECK — Bot Owner | Extra Owner | Server Owner
 // ═══════════════════════════════════════════════════════════════
 const isBotOwner = client.config.owner?.includes(message.author.id) || false;
 const isExtraOwner = client.config.extraowners?.includes(message.author.id) || false;
 const isServerOwner = message.guild.ownerId === message.author.id;

 if (!isBotOwner && !isExtraOwner && !isServerOwner) {
 return message.channel.send(errorContainer(
 `${client.emoji.error} | Only **Bot Owner**, **Extra Owner**, or **Server Owner** can use this command.`
 ));
 }
 // ═══════════════════════════════════════════════════════════════

 // ─── PARSE ARGS ───
 // Support: !lockrole @role (auto-add), !lockrole add @role, !lockrole remove @role, !lockrole list
 let subCommand = args[0]?.toLowerCase();
 let roleInput = args[1];

 // If first arg is a role mention/ID (not a subcommand), treat as "add"
 const isRoleMention = subCommand?.startsWith('<@&') || subCommand?.startsWith('<@') || /^\d{17,19}$/.test(subCommand);
 const isSubCommand = ['add', 'remove', 'list', 'unlock'].includes(subCommand);

 if (isRoleMention || (!isSubCommand && subCommand)) {
 // Treat as: !lockrole @role
 roleInput = subCommand;
 subCommand = 'add';
 } else if (!subCommand) {
 return message.channel.send(errorContainer(
 `${client.emoji.error} | **Usage:**\n` +
 `\`${prefix}lockrole @role\` — Lock a role\n` +
 `\`${prefix}lockrole add @role\` — Lock a role\n` +
 `\`${prefix}lockrole remove/unlock @role\` — Unlock a role\n` +
 `\`${prefix}lockrole list\` — List all locked roles`
 ));
 }

 const dbKey = `lockedRoles_${message.guild.id}`;

 // ─── LIST ───
 if (subCommand === 'list') {
 const lockedRoles = await client.db.get(dbKey) || [];
 if (lockedRoles.length === 0) {
 return message.channel.send(successContainer(`${client.emoji.info} | No locked roles in this server.`));
 }

 let listText = `**Locked Roles (${lockedRoles.length}):**\n\n`;
 for (const roleId of lockedRoles) {
 const role = message.guild.roles.cache.get(roleId);
 listText += `• ${role ? `**${role.name}**` : 'Unknown Role'} \`(${roleId})\`\n`;
 }

 return message.channel.send(successContainer(listText));
 }

 // ─── ADD / REMOVE ───
 if (!roleInput) {
 return message.channel.send(errorContainer(`${client.emoji.error} | Please mention a role or provide its ID.`));
 }

 const roleId = roleInput.replace(/[<@&>]/g, "");
 const role = message.guild.roles.cache.get(roleId);

 if (!role) {
 return message.channel.send(errorContainer(`${client.emoji.error} | Could not find that role. Make sure to mention it or use its ID.`));
 }

 let lockedRoles = await client.db.get(dbKey) || [];

 if (subCommand === 'add') {
 if (lockedRoles.includes(role.id)) {
 return message.channel.send(errorContainer(`${client.emoji.error} | **${role.name}** is already locked.`));
 }

 lockedRoles.push(role.id);
 await client.db.set(dbKey, lockedRoles);

 return message.channel.send(successContainer(
 `${client.emoji.tick2} | **${role.name}** [\`${role.id}\`] has been **locked**.\n` +
 `⚠️ Anyone (except owner/extra-owner) who assigns or removes this role will be **kicked instantly**.`
 ));
 }

 if (subCommand === 'remove' || subCommand === 'unlock') {
 if (!lockedRoles.includes(role.id)) {
 return message.channel.send(errorContainer(`${client.emoji.error} | **${role.name}** is not locked.`));
 }

 lockedRoles = lockedRoles.filter(id => id !== role.id);
 await client.db.set(dbKey, lockedRoles);

 return message.channel.send(successContainer(
 `${client.emoji.tick2} | **${role.name}** [\`${role.id}\`] has been **unlocked**.`
 ));
 }
 }
};