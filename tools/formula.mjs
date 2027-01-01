// SPDX-License-Identifier: Apache-2.0
//
// The formula of `brew install cliuxdev/tap/cliux`, for one version: the package
// as it lies on npm, held to its digest. `release.mjs` writes it beside the
// packages, and it goes to github.com/CliuxDev/homebrew-tap as Formula/cliux.rb
// once that version is on npm.
export const formula = ({ version, sha256, url = `https://registry.npmjs.org/@cliux/cli/-/cli-${version}.tgz` }) => `class Cliux < Formula
  include Language::Node::Shebang

  desc "Websites built with Cliux from the terminal: code, content and plugins"
  homepage "https://cliux.com"
  url "${url}"
  sha256 "${sha256}"
  license "Apache-2.0"

  depends_on "node"

  def install
    system "npm", "install", *std_npm_args
    # The Node it came with runs it, whatever other Node is on the computer.
    rewrite_shebang detected_node_shebang, libexec/"lib/node_modules/@cliux/cli/dist/cliux.js"
    bin.install_symlink libexec.glob("bin/*")
    generate_completions_from_executable(bin/"cliux", "completion")
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/cliux --version")
    system bin/"cliux", "plugins", "init", "hours", "--name", "Opening hours", "--kind", "both"
    assert_match "\\"status\\": \\"ok\\"", shell_output("#{bin}/cliux plugins check hours --json")
  end
end
`
