#!/bin/bash
# SPDX-License-Identifier: Apache-2.0
#
# Installs the formula in release/ with Homebrew, from the package beside it and
# not from npm, tries it, and takes it away again:  bash tools/try-formula.sh release
#
# For a computer nobody minds: Homebrew brings Node and may update what is there.
set -euo pipefail
release=$(cd "$1" && pwd)
export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1 HOMEBREW_NO_ANALYTICS=1
tap=cliuxcom/trial

brew tap-new --no-git "$tap" > /dev/null
file="$(brew --repository)/Library/Taps/cliuxcom/homebrew-trial/Formula/cliux.rb"
mkdir -p "$(dirname "$file")"
cp "$release/cliux.rb" "$file"
# An older Homebrew asks for no trust.
if brew commands --quiet | grep -qx trust; then brew trust --formula "$tap/cliux"; fi
brew style "$tap/cliux"
brew audit --strict --formula "$tap/cliux"

# The version is not on npm yet, so its package is taken from here. The digest stays.
sed -i.was "s|^  url .*|  url \"file://$release/cli.tgz\"\n  version \"$(sed -n 's|.*/cli-\(.*\)\.tgz"|\1|p' "$release/cliux.rb")\"|" "$file"
rm "$file.was"
brew install --build-from-source --formula "$tap/cliux"
brew test "$tap/cliux"

prefix=$(brew --prefix)
head -1 "$prefix/bin/cliux" | grep -q "^#!$prefix/opt/node/bin/node" || { echo "It is run by another Node: $(head -1 "$prefix/bin/cliux")"; exit 1; }
for file in etc/bash_completion.d/cliux share/zsh/site-functions/_cliux share/fish/vendor_completions.d/cliux.fish; do
  grep -q plugins "$prefix/$file" || { echo "There is no completion in $file"; exit 1; }
done
"$prefix/bin/cliux" commands > /dev/null

brew uninstall --formula "$tap/cliux"
brew untap "$tap"
[ ! -e "$prefix/bin/cliux" ] || { echo "Something of it is left"; exit 1; }
echo "The formula works: installed, tried, taken away."
