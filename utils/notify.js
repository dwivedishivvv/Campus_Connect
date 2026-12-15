const Notification = require('../models/Notification');

/** Create a notification. Never throws: a failed notification must not break the main action. */
const notify = async (data) => {
  try {
    await Notification.create(data);
  } catch (err) {
    console.error('Notification failed:', err.message);
  }
};

module.exports = { notify };
