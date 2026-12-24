// Changes on every build, so the /music offline cache knows to refresh.
module.exports = {
  version: Date.now().toString(36),
};
